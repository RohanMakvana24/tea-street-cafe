'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Float, OrbitControls, useCursor } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { PhysicalBookSheet } from '@/lib/menu/bookPagination';
import {
  createWarmIvoryPlaceholderTexture,
  getSheetFacePhotoUrls,
  loadMenuPhoto,
  paintCoverRoughnessCanvas,
  paintSheetFace,
} from '@/lib/menu/bookPageTextures';
import { ShopId, ShopMenuGroup } from '@/lib/data/menuData';

const PAGE_WIDTH = 1.28;
const PAGE_HEIGHT = 1.71;
const PAGE_DEPTH = 0.003;
const PAGE_SEGMENTS = 30;
const SEGMENT_WIDTH = PAGE_WIDTH / PAGE_SEGMENTS;

const EASING_FACTOR = 0.48;
const EASING_FACTOR_FOLD = 0.3;
const INSIDE_CURVE_STRENGTH = 0.115;
const OUTSIDE_CURVE_STRENGTH = 0.032;
const TURNING_CURVE_STRENGTH = 0.11;

export type BookCameraFocus = 'spread' | 'left' | 'right';

/** Shortest-arc frame-rate independent angle damping (pure Three.js replacement for maath dampAngle) */
function dampAngle(
  current: number,
  target: number,
  smoothTime: number,
  delta: number
): number {
  const lambda = 1 / Math.max(0.0001, smoothTime);
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const factor = 1 - Math.exp(-lambda * Math.min(delta, 0.1));
  return current + diff * factor;
}

/** Builds the shared 30-segment skinned page BoxGeometry pivoted cleanly at the left spine */
function createSkinnedPageGeometry(): THREE.BoxGeometry {
  const geom = new THREE.BoxGeometry(
    PAGE_WIDTH,
    PAGE_HEIGHT,
    PAGE_DEPTH,
    PAGE_SEGMENTS,
    2
  );
  geom.translate(PAGE_WIDTH / 2, 0, 0);

  const position = geom.attributes.position;
  const vertex = new THREE.Vector3();
  const skinIndexes: number[] = [];
  const skinWeights: number[] = [];

  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    const x = vertex.x;
    const skinIndex = Math.max(
      0,
      Math.min(PAGE_SEGMENTS - 1, Math.floor(x / SEGMENT_WIDTH))
    );
    const skinWeight = Math.min(1, Math.max(0, (x % SEGMENT_WIDTH) / SEGMENT_WIDTH));
    skinIndexes.push(skinIndex, skinIndex + 1, 0, 0);
    skinWeights.push(1 - skinWeight, skinWeight, 0, 0);
  }

  geom.setAttribute(
    'skinIndex',
    new THREE.Uint16BufferAttribute(skinIndexes, 4)
  );
  geom.setAttribute(
    'skinWeight',
    new THREE.Float32BufferAttribute(skinWeights, 4)
  );

  return geom;
}

/** Detects software WebGL renderers (SwiftShader / llvmpipe / WARP) for rendering-cost scaling only */
function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/** Generates zero-dependency studio RoomEnvironment reflections for gold foil & linen realism */
function StudioEnvironment() {
  const get = useThree((state) => state.get);

  useEffect(() => {
    const { gl, scene } = get();
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
      envTarget.dispose();
      pmrem.dispose();
    };
  }, [get]);

  return null;
}

interface BookSheet3DProps {
  sheet: PhysicalBookSheet;
  totalSheets: number;
  delayedPage: number;
  opened: boolean;
  bookClosed: boolean;
  pageGeometry: THREE.BoxGeometry;
  coverRoughnessTex: THREE.CanvasTexture;
  placeholderTex: THREE.CanvasTexture;
  shopMap: Record<ShopId, ShopMenuGroup>;
  totalChapters: number;
  totalItems: number;
  textureWidth: number;
  textureHeight: number;
  maxAnisotropy: number;
  fontsReadyTick: number;
  reducedMotion: boolean;
  onSelectPage: (targetPage: number) => void;
}

const WHITE_COLOR = new THREE.Color('#ffffff');
const HOVER_EMISSIVE = new THREE.Color('#d49a45');

/**
 * Single physical 30-bone SkinnedMesh sheet from the book-slider-3d rig.
 * Lazily renders crisp editorial CanvasTextures only when near the active spread.
 */
function BookSheet3D({
  sheet,
  totalSheets,
  delayedPage,
  opened,
  bookClosed,
  pageGeometry,
  coverRoughnessTex,
  placeholderTex,
  shopMap,
  totalChapters,
  totalItems,
  textureWidth,
  textureHeight,
  maxAnisotropy,
  fontsReadyTick,
  reducedMotion,
  onSelectPage,
}: BookSheet3DProps) {
  const number = sheet.sheetIndex;
  const isCoverFront = number === 0;
  const isCoverBack = number === totalSheets - 1;
  const isNearVisible =
    Math.abs(number - delayedPage) <= 2 ||
    Math.abs(number + 1 - delayedPage) <= 2 ||
    isCoverFront ||
    isCoverBack;

  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.SkinnedMesh>(null);
  const turnedAtRef = useRef<number>(0);
  const lastOpenedRef = useRef<boolean>(opened);
  const [highlighted, setHighlighted] = useState(false);

  useCursor(highlighted);

  // Build 31-bone skeleton & 6-face materials once per sheet
  const { skinnedMesh, disposeMeshResources } = useMemo(() => {
    const bones: THREE.Bone[] = [];
    for (let i = 0; i <= PAGE_SEGMENTS; i++) {
      const bone = new THREE.Bone();
      bone.position.x = i === 0 ? 0 : SEGMENT_WIDTH;
      if (i > 0) {
        bones[i - 1].add(bone);
      }
      bones.push(bone);
    }
    const skeleton = new THREE.Skeleton(bones);

    const edgeColor = isCoverFront || isCoverBack ? '#163324' : '#ede2ce';
    const spineColor = isCoverFront || isCoverBack ? '#11281c' : '#d5c7b0';

    const edgeMaterials = [
      new THREE.MeshStandardMaterial({ color: edgeColor, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: spineColor, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: edgeColor, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: edgeColor, roughness: 0.85 }),
    ];

    // Glare-free matte cotton paper for menu faces; rich satin linen + metallic gold foil for covers
    const fMat = new THREE.MeshStandardMaterial({
      color: WHITE_COLOR,
      map: placeholderTex,
      ...(isCoverFront
        ? {
            roughnessMap: coverRoughnessTex,
            roughness: 0.88,
            metalness: 0.28,
            envMapIntensity: 0.85,
          }
        : {
            roughness: 0.96,
            metalness: 0.0,
            envMapIntensity: 0.1,
          }),
      emissive: HOVER_EMISSIVE,
      emissiveIntensity: 0,
    });

    const bMat = new THREE.MeshStandardMaterial({
      color: WHITE_COLOR,
      map: placeholderTex,
      ...(isCoverBack
        ? {
            roughness: 0.72,
            metalness: 0.18,
            envMapIntensity: 0.72,
          }
        : {
            roughness: 0.96,
            metalness: 0.0,
            envMapIntensity: 0.1,
          }),
      emissive: HOVER_EMISSIVE,
      emissiveIntensity: 0,
    });

    const materials = [...edgeMaterials, fMat, bMat];
    const mesh = new THREE.SkinnedMesh(pageGeometry, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.add(skeleton.bones[0]);
    mesh.bind(skeleton);

    const dispose = () => {
      for (const m of edgeMaterials) m.dispose();
      fMat.dispose();
      bMat.dispose();
      skeleton.dispose();
    };

    return {
      skinnedMesh: mesh,
      disposeMeshResources: dispose,
    };
  }, [pageGeometry, coverRoughnessTex, placeholderTex, isCoverFront, isCoverBack]);

  useEffect(() => {
    return () => disposeMeshResources();
  }, [disposeMeshResources]);

  // Lazy-create & paint crisp front/back CanvasTextures only when near active spread
  const frontTexRef = useRef<THREE.CanvasTexture | null>(null);
  const backTexRef = useRef<THREE.CanvasTexture | null>(null);
  const paintedVersionRef = useRef<number>(-1);

  useEffect(() => {
    // Free GPU texture memory for sheets far outside the active reading window
    if (!isNearVisible) {
      const mesh = meshRef.current;
      if (mesh && Array.isArray(mesh.material)) {
        const fMat = mesh.material[4] as THREE.MeshStandardMaterial | undefined;
        const bMat = mesh.material[5] as THREE.MeshStandardMaterial | undefined;
        if (fMat && frontTexRef.current) {
          fMat.map = placeholderTex;
          fMat.needsUpdate = true;
        }
        if (bMat && backTexRef.current) {
          bMat.map = placeholderTex;
          bMat.needsUpdate = true;
        }
      }
      frontTexRef.current?.dispose();
      backTexRef.current?.dispose();
      frontTexRef.current = null;
      backTexRef.current = null;
      return;
    }

    let cancelled = false;

    const ensureAndPaint = () => {
      if (cancelled) return;
      const mesh = meshRef.current;
      if (!mesh || !Array.isArray(mesh.material)) return;
      const fMat = mesh.material[4] as THREE.MeshStandardMaterial | undefined;
      const bMat = mesh.material[5] as THREE.MeshStandardMaterial | undefined;
      if (!fMat || !bMat) return;

      if (
        !frontTexRef.current ||
        (frontTexRef.current.image as HTMLCanvasElement).width !== textureWidth
      ) {
        frontTexRef.current?.dispose();
        const cFront = document.createElement('canvas');
        cFront.width = textureWidth;
        cFront.height = textureHeight;
        const tFront = new THREE.CanvasTexture(cFront);
        tFront.colorSpace = THREE.SRGBColorSpace;
        tFront.anisotropy = maxAnisotropy;
        tFront.generateMipmaps = true;
        tFront.minFilter = THREE.LinearMipmapLinearFilter;
        tFront.magFilter = THREE.LinearFilter;
        frontTexRef.current = tFront;
        fMat.map = tFront;
        fMat.needsUpdate = true;
      }

      if (
        !backTexRef.current ||
        (backTexRef.current.image as HTMLCanvasElement).width !== textureWidth
      ) {
        backTexRef.current?.dispose();
        const cBack = document.createElement('canvas');
        cBack.width = textureWidth;
        cBack.height = textureHeight;
        const tBack = new THREE.CanvasTexture(cBack);
        tBack.colorSpace = THREE.SRGBColorSpace;
        tBack.anisotropy = maxAnisotropy;
        tBack.generateMipmaps = true;
        tBack.minFilter = THREE.LinearMipmapLinearFilter;
        tBack.magFilter = THREE.LinearFilter;
        backTexRef.current = tBack;
        bMat.map = tBack;
        bMat.needsUpdate = true;
      }

      paintSheetFace(
        frontTexRef.current.image as HTMLCanvasElement,
        sheet.front,
        shopMap,
        totalChapters,
        totalItems
      );
      frontTexRef.current.needsUpdate = true;

      paintSheetFace(
        backTexRef.current.image as HTMLCanvasElement,
        sheet.back,
        shopMap,
        totalChapters,
        totalItems
      );
      backTexRef.current.needsUpdate = true;

      paintedVersionRef.current = fontsReadyTick;
    };

    ensureAndPaint();

    // Load any editorial food photographs used on either face, then repaint cleanly
    const urls = Array.from(
      new Set([
        ...getSheetFacePhotoUrls(sheet.front),
        ...getSheetFacePhotoUrls(sheet.back),
      ])
    );

    if (urls.length > 0) {
      Promise.all(urls.map((u) => loadMenuPhoto(u))).then(() => {
        if (!cancelled) {
          ensureAndPaint();
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [
    isNearVisible,
    sheet,
    shopMap,
    totalChapters,
    totalItems,
    textureWidth,
    textureHeight,
    maxAnisotropy,
    fontsReadyTick,
    skinnedMesh,
    placeholderTex,
  ]);

  useEffect(() => {
    return () => {
      frontTexRef.current?.dispose();
      backTexRef.current?.dispose();
      frontTexRef.current = null;
      backTexRef.current = null;
    };
  }, []);

  // Exact curved bone physics from book-slider-3d
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const grp = groupRef.current;
    const mesh = meshRef.current;
    if (!grp || !mesh) return;

    if (Array.isArray(mesh.material)) {
      const fMat = mesh.material[4] as THREE.MeshStandardMaterial | undefined;
      const bMat = mesh.material[5] as THREE.MeshStandardMaterial | undefined;
      if (fMat && bMat) {
        const targetEmissive = highlighted ? 0.06 : 0;
        const nextIntensity = THREE.MathUtils.lerp(
          fMat.emissiveIntensity,
          targetEmissive,
          0.14
        );
        fMat.emissiveIntensity = nextIntensity;
        bMat.emissiveIntensity = nextIntensity;
      }
    }

    if (lastOpenedRef.current !== opened) {
      turnedAtRef.current = performance.now();
      lastOpenedRef.current = opened;
    }

    let turningTime = Math.min(400, performance.now() - turnedAtRef.current) / 400;
    turningTime = Math.sin(turningTime * Math.PI);

    let targetRotation = opened ? -Math.PI / 2 : Math.PI / 2;
    if (!bookClosed) {
      targetRotation += THREE.MathUtils.degToRad(number * 0.26);
    }

    const easeFactor = reducedMotion ? 0.12 : EASING_FACTOR;
    const foldFactor = reducedMotion ? 0.12 : EASING_FACTOR_FOLD;
    const bones = mesh.skeleton.bones;

    for (let i = 0; i < bones.length; i++) {
      const target = i === 0 ? grp : bones[i];

      const insideCurveIntensity = i < 8 ? Math.sin(i * 0.2 + 0.25) : 0;
      const outsideCurveIntensity = i >= 8 ? Math.cos(i * 0.3 + 0.09) : 0;
      const turningIntensity =
        Math.sin(i * Math.PI * (1 / bones.length)) * turningTime;

      let rotationAngle =
        INSIDE_CURVE_STRENGTH * insideCurveIntensity * targetRotation -
        OUTSIDE_CURVE_STRENGTH * outsideCurveIntensity * targetRotation +
        TURNING_CURVE_STRENGTH * turningIntensity * targetRotation;

      let foldRotationAngle = THREE.MathUtils.degToRad(
        Math.sin(targetRotation) * 2
      );

      if (bookClosed) {
        if (i === 0) {
          rotationAngle = targetRotation;
          foldRotationAngle = 0;
        } else {
          rotationAngle = 0;
          foldRotationAngle = 0;
        }
      }

      target.rotation.y = dampAngle(
        target.rotation.y,
        rotationAngle,
        easeFactor,
        delta
      );

      const foldIntensity =
        i > 8
          ? Math.sin(i * Math.PI * (1 / bones.length) - 0.5) * turningTime
          : 0;

      target.rotation.x = dampAngle(
        target.rotation.x,
        foldRotationAngle * foldIntensity,
        foldFactor,
        delta
      );
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Ignore pointer drags (OrbitControls rotation) so orbiting never accidentally turns pages
    if (e.delta > 6) return;
    onSelectPage(opened ? number : number + 1);
    setHighlighted(false);
  };

  return (
    <group
      ref={groupRef}
      onPointerEnter={(e) => {
        e.stopPropagation();
        setHighlighted(true);
      }}
      onPointerLeave={(e) => {
        e.stopPropagation();
        setHighlighted(false);
      }}
      onClick={handleClick}
    >
      <primitive
        ref={meshRef}
        object={skinnedMesh}
        position-z={-number * PAGE_DEPTH + delayedPage * PAGE_DEPTH}
      />
    </group>
  );
}

interface BookAssemblyProps {
  sheets: PhysicalBookSheet[];
  page: number;
  shopMap: Record<ShopId, ShopMenuGroup>;
  totalChapters: number;
  totalItems: number;
  isSoftwareGl: boolean;
  reducedMotion: boolean;
  onSelectPage: (targetPage: number) => void;
  onDelayedPageChange?: (delayed: number) => void;
}

function BookAssembly({
  sheets,
  page,
  shopMap,
  totalChapters,
  totalItems,
  isSoftwareGl,
  reducedMotion,
  onSelectPage,
  onDelayedPageChange,
}: BookAssemblyProps) {
  const { gl, size } = useThree();
  const [delayedPage, setDelayedPage] = useState(page);
  const [fontsReadyTick, setFontsReadyTick] = useState(0);
  const bookCenterRef = useRef<THREE.Group>(null);

  // Trigger a crisp repaint once Playfair Display & Plus Jakarta Sans finish loading
  useEffect(() => {
    let mounted = true;
    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(() => {
        if (mounted) setFontsReadyTick((n) => n + 1);
      });
    }
    return () => {
      mounted = false;
    };
  }, []);

  // Cascading rapid page-turn animation when jumping across multiple spreads (just like book-slider-3d)
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const step = () => {
      setDelayedPage((current) => {
        if (current === page) return current;
        const diff = Math.abs(page - current);
        const delayMs = reducedMotion ? 16 : diff > 2 ? 48 : 135;
        timeoutId = setTimeout(step, delayMs);
        return page > current ? current + 1 : current - 1;
      });
    };

    step();
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [page, reducedMotion]);

  useEffect(() => {
    onDelayedPageChange?.(delayedPage);
  }, [delayedPage, onDelayedPageChange]);

  const pageGeometry = useMemo(() => createSkinnedPageGeometry(), []);
  const placeholderTex = useMemo(() => createWarmIvoryPlaceholderTexture(), []);
  const coverRoughnessTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 684;
    paintCoverRoughnessCanvas(c);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      pageGeometry.dispose();
      placeholderTex.dispose();
      coverRoughnessTex.dispose();
    };
  }, [pageGeometry, placeholderTex, coverRoughnessTex]);

  // Smoothly center the book on screen whether closed on Front Cover, Open Spread, or Closed on Back Cover
  useFrame((_, rawDelta) => {
    const grp = bookCenterRef.current;
    if (!grp) return;
    const delta = Math.min(rawDelta, 0.05);
    let targetX = 0;
    if (delayedPage === 0) {
      targetX = -PAGE_WIDTH * 0.5;
    } else if (delayedPage >= sheets.length) {
      targetX = PAGE_WIDTH * 0.5;
    }
    grp.position.x = THREE.MathUtils.damp(grp.position.x, targetX, 6.5, delta);
  });

  const isCompactViewport = size.width < 768;
  const textureWidth = isSoftwareGl || isCompactViewport ? 1024 : 1400;
  const textureHeight = isSoftwareGl || isCompactViewport ? 1368 : 1870;
  const maxAnisotropy = Math.min(16, gl.capabilities.getMaxAnisotropy());
  const bookClosed = delayedPage === 0 || delayedPage === sheets.length;
  const spineThickness = Math.max(0.055, sheets.length * PAGE_DEPTH * 1.12);

  return (
    <group position={[0, 0.04, 0]}>
      <Float
        rotation-x={bookClosed ? -0.1 : -0.02}
        floatIntensity={reducedMotion ? 0 : bookClosed ? 0.2 : 0.015}
        speed={reducedMotion ? 0 : bookClosed ? 1.3 : 0.9}
        rotationIntensity={reducedMotion ? 0 : bookClosed ? 0.16 : 0.008}
      >
        <group ref={bookCenterRef}>
          {/* Authentic Forest-Green Linen Hardcover Spine Backing */}
          <mesh
            position={[0, 0, -spineThickness * 0.52]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.045, PAGE_HEIGHT + 0.036, spineThickness]} />
            <meshStandardMaterial color="#153224" roughness={0.82} metalness={0.08} />
          </mesh>

          <group rotation-y={-Math.PI / 2}>
            {sheets.map((sheet) => (
              <BookSheet3D
                key={sheet.sheetIndex}
                sheet={sheet}
                totalSheets={sheets.length}
                delayedPage={delayedPage}
                opened={delayedPage > sheet.sheetIndex}
                bookClosed={bookClosed}
                pageGeometry={pageGeometry}
                coverRoughnessTex={coverRoughnessTex}
                placeholderTex={placeholderTex}
                shopMap={shopMap}
                totalChapters={totalChapters}
                totalItems={totalItems}
                textureWidth={textureWidth}
                textureHeight={textureHeight}
                maxAnisotropy={maxAnisotropy}
                fontsReadyTick={fontsReadyTick}
                reducedMotion={reducedMotion}
                onSelectPage={onSelectPage}
              />
            ))}
          </group>
        </group>
      </Float>
    </group>
  );
}

const _camPosTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

/** Smoothly frames the 3D book large & crisp across Desktop (1440px) & Mobile (375px) */
function ResponsiveBookCamera({
  isClosed,
  cameraFocus,
  resetCounter,
  isSoftwareGl,
}: {
  isClosed: boolean;
  cameraFocus: BookCameraFocus;
  resetCounter: number;
  isSoftwareGl: boolean;
}) {
  const { camera, size } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const animatingRef = useRef(true);

  useEffect(() => {
    animatingRef.current = true;
  }, [isClosed, cameraFocus, resetCounter, size.width, size.height]);

  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (animatingRef.current) {
      const delta = Math.min(rawDelta, 0.05);
      const aspect = size.width / Math.max(1, size.height);
      const isNarrow = aspect < 0.85;
      const vFovRad = THREE.MathUtils.degToRad(34);
      const vHalfTan = Math.tan(vFovRad / 2);
      const hHalfTan = vHalfTan * Math.max(0.42, aspect);

      let targetX = 0;
      let targetY = isClosed ? 0.14 : 0.08;
      let targetZ = 3.2;
      let lookX = 0;
      let lookY = 0.02;

      if (isClosed) {
        const distH = (PAGE_HEIGHT * 1.24) / (2 * vHalfTan);
        const distW = (PAGE_WIDTH * 1.38) / (2 * hHalfTan);
        targetZ = Math.max(2.9, Math.min(4.8, Math.max(distH, distW)));
        targetX = isNarrow ? 0 : -0.14;
        targetY = isNarrow ? 0.1 : 0.2;
      } else if (cameraFocus === 'left' || cameraFocus === 'right') {
        const sign = cameraFocus === 'left' ? -1 : 1;
        targetX = sign * PAGE_WIDTH * 0.5;
        lookX = sign * PAGE_WIDTH * 0.5;
        const distH = (PAGE_HEIGHT * 1.18) / (2 * vHalfTan);
        const distW = (PAGE_WIDTH * 1.12) / (2 * hHalfTan);
        targetZ = Math.max(2.35, Math.min(4.1, Math.max(distH, distW)));
        targetY = 0.05;
        lookY = 0.02;
      } else {
        // Fit the full two-page open spread generously so menu text is large & clear
        const distH = (PAGE_HEIGHT * 1.24) / (2 * vHalfTan);
        const distW = (PAGE_WIDTH * 2.12) / (2 * hHalfTan);
        targetZ = Math.max(2.85, Math.min(6.0, Math.max(distH, distW)));
        targetY = isNarrow ? 0.1 : 0.14;
        lookY = 0.02;
      }

      _camPosTarget.set(targetX, targetY, targetZ);
      _lookTarget.set(lookX, lookY, 0);

      camera.position.lerp(_camPosTarget, 1 - Math.exp(-7 * delta));
      controls.target.lerp(_lookTarget, 1 - Math.exp(-7 * delta));
      controls.update();

      if (
        camera.position.distanceTo(_camPosTarget) < 0.01 &&
        controls.target.distanceTo(_lookTarget) < 0.01
      ) {
        animatingRef.current = false;
      }
    } else if (!isSoftwareGl) {
      controls.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping={!isSoftwareGl}
      dampingFactor={0.08}
      minDistance={1.75}
      maxDistance={6.8}
      minPolarAngle={Math.PI * 0.28}
      maxPolarAngle={Math.PI * 0.62}
      minAzimuthAngle={-Math.PI * 0.34}
      maxAzimuthAngle={Math.PI * 0.34}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

export interface ThreeBookSceneProps {
  sheets: PhysicalBookSheet[];
  page: number;
  shopMap: Record<ShopId, ShopMenuGroup>;
  totalChapters: number;
  totalItems: number;
  cameraFocus: BookCameraFocus;
  resetCounter: number;
  reducedMotion: boolean;
  onSelectPage: (targetPage: number) => void;
}

export function ThreeBookScene({
  sheets,
  page,
  shopMap,
  totalChapters,
  totalItems,
  cameraFocus,
  resetCounter,
  reducedMotion,
  onSelectPage,
}: ThreeBookSceneProps) {
  const [isSoftwareGl] = useState(() => detectSoftwareWebGL());
  const isClosed = page === 0 || page >= sheets.length;

  return (
    <div className="relative h-full w-full select-none bg-white">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ position: [-0.14, 0.2, 3.25], fov: 34, near: 0.1, far: 40 }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.96,
        }}
      >
        <color attach="background" args={['#ffffff']} />

        <StudioEnvironment />

        {/* Calibrated Museum-Print Studio Lighting (Rich Warm Paper, Zero Text Glare) */}
        <hemisphereLight args={['#ffffff', '#efe6d5', 0.62]} />
        <directionalLight
          position={[1.8, 3.6, 4.4]}
          intensity={0.96}
          color="#fffbf3"
          castShadow={!isSoftwareGl}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-2.8}
          shadow-camera-right={2.8}
          shadow-camera-top={2.4}
          shadow-camera-bottom={-2.4}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
        <directionalLight
          position={[-3.0, 2.2, 2.8]}
          intensity={0.3}
          color="#f3f6ff"
        />

        <BookAssembly
          sheets={sheets}
          page={page}
          shopMap={shopMap}
          totalChapters={totalChapters}
          totalItems={totalItems}
          isSoftwareGl={isSoftwareGl}
          reducedMotion={reducedMotion}
          onSelectPage={onSelectPage}
        />

        {/* Subtle Studio Shadow Grounding Plane Directly Below Book */}
        <mesh
          position={[0, -1.16, 0]}
          rotation-x={-Math.PI / 2}
          receiveShadow={!isSoftwareGl}
        >
          <planeGeometry args={[18, 18]} />
          <shadowMaterial transparent opacity={0.12} />
        </mesh>

        <ResponsiveBookCamera
          isClosed={isClosed}
          cameraFocus={cameraFocus}
          resetCounter={resetCounter}
          isSoftwareGl={isSoftwareGl}
        />
      </Canvas>
    </div>
  );
}
