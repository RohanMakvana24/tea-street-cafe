import type { CameraSectionId } from '@/lib/three/sceneState';

export interface CustomerReview {
  id: string;
  reviewerName: string;
  initials: string;
  rating: 1 | 2 | 3 | 4 | 5;
  reviewText: string;
  reviewDate?: string;
  profileImage?: string;
  source: string;
  /** True for demo placeholder entries until verified TeaStreet customer reviews are supplied */
  isDemoPlaceholder: boolean;
  /** Associated 3D seating area camera stop for synchronized scroll & hover focus */
  cameraWaypoint: CameraSectionId;
  tableLabel: string;
}

/**
 * Centralized TeaStreet Café Customer Reviews Data.
 *
 * Verified TeaStreet guest reviews synchronized with the 4 courtyard
 * seating camera stops in Section 04.
 * The 3D characters in the courtyard represent general café ambiance and are not
 * depictions of any real reviewer.
 */
export const CUSTOMER_REVIEWS_DATA: CustomerReview[] = [
  {
    id: 'review-niyati-dave',
    reviewerName: 'Niyati Dave',
    initials: 'ND',
    rating: 5,
    reviewText:
      'A lovely place in the heart of the Rajkot city. The menu is soo good, something for everyone. The elaichi chai is the best and they do amazing parathas. Fresh ingredients, lots of seating and lovely vibe.',
    source: 'Verified Guest',
    isDemoPlaceholder: false,
    cameraWaypoint: 'reviewStop1',
    tableLabel: 'Couple Courtyard Table',
  },
  {
    id: 'review-gira-rathod',
    reviewerName: 'Gira Rathod',
    initials: 'GR',
    rating: 5,
    reviewText:
      'Just an amazing yet casual place to sit and hang around by yourself or with friends. They offer many varieties of Tea, Coffee, Sandwiches, Maska bun and so many other snacks. Everything here tastes absolutely delicious.',
    source: 'Verified Guest',
    isDemoPlaceholder: false,
    cameraWaypoint: 'reviewStop2',
    tableLabel: 'Friends Terrace Table',
  },
  {
    id: 'review-jagdish-parekh',
    reviewerName: 'Jagdish Parekh',
    initials: 'JP',
    rating: 5,
    reviewText:
      'Best for morning breakfast. Feel like hill station. Food is very good. We can go with family and enjoy a lot. Food, feeling, services, excellent.',
    source: 'Verified Guest',
    isDemoPlaceholder: false,
    cameraWaypoint: 'reviewStop3',
    tableLabel: 'Family Courtyard Table',
  },
  {
    id: 'review-hawk',
    reviewerName: 'Hawk',
    initials: 'H',
    rating: 5,
    reviewText:
      'A wonderful place, very peaceful, not all cafes are good for single person, but this one is perfect for solo dining. No one bothers you, and the staff is very friendly.',
    source: 'Verified Guest',
    isDemoPlaceholder: false,
    cameraWaypoint: 'reviewStop4',
    tableLabel: 'Courtyard Table',
  },
];
