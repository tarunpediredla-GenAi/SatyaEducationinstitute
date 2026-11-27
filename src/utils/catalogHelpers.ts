import type {
  CatalogProduct,
  CourseLesson,
  CoursePriceTierFilter,
} from './commerceRules';
import { matchesCoursePriceTier } from './commerceRules';
import type { LessonProgressRecord } from '../components/UserDashboardView';

export type CatalogCollectionFilter = 'all' | 'courses' | 'books' | 'storybooks';
export type CatalogSortOption = 'featured' | 'price-asc' | 'price-desc' | 'title';
export type CatalogLevelFilter = 'all' | 'Beginner' | 'Intermediate' | 'Advanced';

export interface CatalogFilterCriteria {
  collection: CatalogCollectionFilter;
  category: string;
  priceTier: CoursePriceTierFilter;
  level: CatalogLevelFilter;
  searchQuery: string;
  sortBy: CatalogSortOption;
}

export interface SyllabusModuleGroup {
  moduleTitle: string;
  lessons: CourseLesson[];
  totalMinutes: number;
}

export interface ParsedSyllabusOutlineItem {
  label: string;
  detail: string;
}

export function matchesCollectionFilter(
  product: CatalogProduct,
  collection: CatalogCollectionFilter
): boolean {
  if (collection === 'all') return true;
  if (collection === 'courses') return product.type === 'course';
  if (collection === 'books') return product.type === 'book';
  if (collection === 'storybooks') return product.type === 'storybook';
  return true;
}

export function filterAndSortCatalog(
  products: CatalogProduct[],
  criteria: CatalogFilterCriteria
): CatalogProduct[] {
  const normalizedQuery = criteria.searchQuery.trim().toLowerCase();

  return products
    .filter((prod) => {
      if (prod.status !== 'published') return false;
      if (!matchesCollectionFilter(prod, criteria.collection)) return false;

      if (criteria.category !== 'All' && prod.category !== criteria.category) {
        return false;
      }

      if (criteria.level !== 'all') {
        if (!prod.level.toLowerCase().includes(criteria.level.toLowerCase())) {
          return false;
        }
      }

      if (criteria.priceTier !== 'all' && !matchesCoursePriceTier(prod.priceInr, criteria.priceTier)) {
        return false;
      }

      if (normalizedQuery.length > 0) {
        const haystack = [
          prod.title,
          prod.category,
          prod.shortDescription,
          prod.description,
          prod.authorOrInstructor,
          prod.language,
          prod.coverType,
        ]
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(normalizedQuery)) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      if (criteria.sortBy === 'price-asc') return a.priceInr - b.priceInr;
      if (criteria.sortBy === 'price-desc') return b.priceInr - a.priceInr;
      if (criteria.sortBy === 'title') return a.title.localeCompare(b.title);
      return Number(b.featured) - Number(a.featured);
    });
}

export function groupLessonsByModule(lessons: CourseLesson[]): SyllabusModuleGroup[] {
  const sorted = [...lessons].sort((a, b) => a.orderIndex - b.orderIndex);
  const moduleMap = new Map<string, CourseLesson[]>();

  for (const lesson of sorted) {
    const key = lesson.moduleTitle.trim() || 'Course Lessons';
    const existing = moduleMap.get(key);
    if (existing) {
      existing.push(lesson);
    } else {
      moduleMap.set(key, [lesson]);
    }
  }

  return Array.from(moduleMap.entries()).map(([moduleTitle, modLessons]) => ({
    moduleTitle,
    lessons: modLessons,
    totalMinutes: modLessons.reduce((sum, l) => sum + (l.durationMinutes || 0), 0),
  }));
}

export function parseSyllabusSummary(syllabusSummary?: string): ParsedSyllabusOutlineItem[] {
  if (!syllabusSummary || !syllabusSummary.trim()) return [];
  return syllabusSummary
    .split('·')
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => {
      const colonIdx = segment.indexOf(':');
      if (colonIdx > 0 && colonIdx < segment.length - 1) {
        return {
          label: segment.slice(0, colonIdx).trim(),
          detail: segment.slice(colonIdx + 1).trim(),
        };
      }
      return {
        label: 'Module',
        detail: segment,
      };
    });
}

export function getResumeLessonForCourse(
  courseId: string,
  courseLessons: CourseLesson[],
  progressByLessonId: Record<string, LessonProgressRecord>
): CourseLesson | null {
  const sorted = [...courseLessons]
    .filter((l) => l.courseId === courseId)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  if (sorted.length === 0) return null;

  const hasAnyRealProgress = sorted.some((l) => {
    const rec = progressByLessonId[l.id];
    return Boolean(rec && (rec.completed || rec.watchedSeconds > 0));
  });

  if (!hasAnyRealProgress) {
    return null;
  }

  // Prefer the first in-progress (watchedSeconds > 0 and not completed) lesson
  const inProgress = sorted.find((l) => {
    const rec = progressByLessonId[l.id];
    return Boolean(rec && !rec.completed && rec.watchedSeconds > 0);
  });
  if (inProgress) return inProgress;

  // Otherwise, the first not-yet-completed lesson after completed ones
  const nextIncomplete = sorted.find((l) => !progressByLessonId[l.id]?.completed);
  if (nextIncomplete) return nextIncomplete;

  // All lessons completed: return the last lesson
  return sorted[sorted.length - 1];
}

export function getProductFormatLabel(product: CatalogProduct): string {
  if (product.format === 'recorded_course') return 'Recorded course';
  if (product.format === 'digital_book') return 'Digital edition (PDF)';
  if (product.format === 'physical_book') return 'Print hardcover';
  if (product.format === 'hybrid_book') return 'Print hardcover & digital PDF';
  return product.coverType;
}

export function getCollectionLabel(type: CatalogProduct['type']): string {
  if (type === 'course') return 'Recorded Course';
  if (type === 'book') return 'Engineering Book';
  return 'Children’s Storybook';
}

export type CheckoutStatusScreen = 'idle' | 'confirmed' | 'pending' | 'failed';

export function classifyVerificationOutcome(params: {
  ok: boolean;
  verified?: boolean;
  cashfreeOrderStatus?: string;
}): Exclude<CheckoutStatusScreen, 'idle'> {
  if (params.ok && params.verified) {
    return 'confirmed';
  }
  const status = String(params.cashfreeOrderStatus || '').toUpperCase();
  if (
    status === 'FAILED' ||
    status === 'EXPIRED' ||
    status === 'TERMINATED' ||
    status === 'USER_DROPPED' ||
    status === 'CANCELLED' ||
    status === 'CREDENTIAL_MISMATCH' ||
    status === 'UNCONFIGURED' ||
    status === 'MISSING_CF_ORDER_ID'
  ) {
    return 'failed';
  }
  return 'pending';
}
