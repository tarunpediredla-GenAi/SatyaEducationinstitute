import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyVerificationOutcome,
  filterAndSortCatalog,
  getResumeLessonForCourse,
  groupLessonsByModule,
  parseSyllabusSummary,
} from './catalogHelpers';
import { INITIAL_COURSE_DETAILS, INITIAL_LESSONS, INITIAL_PRODUCTS } from '../data/sampleCatalog';
import type { CatalogProduct } from './commerceRules';

describe('filterAndSortCatalog', () => {
  const sampleBook: CatalogProduct = {
    id: 'book-test-python',
    title: 'Systems Engineering in Python',
    slug: 'systems-engineering-python',
    type: 'book',
    category: 'Python',
    priceInr: 899,
    originalPriceInr: 899,
    language: 'English',
    format: 'physical_book',
    stock: 25,
    featured: true,
    status: 'published',
    authorOrInstructor: 'Satya Narayana',
    shortDescription: 'Hardcover reference on backend Python architecture.',
    description: 'Detailed chapters on packaging, memory, and reliability.',
    coverType: 'Hardcover Print',
    level: 'Intermediate',
    duration: '340 Pages',
    previewVideoUrl: '',
  };

  const mixedCatalog = [...INITIAL_PRODUCTS, sampleBook];

  it('separates courses, books, and storybooks cleanly by collection filter', () => {
    const coursesOnly = filterAndSortCatalog(mixedCatalog, {
      collection: 'courses',
      category: 'All',
      priceTier: 'all',
      level: 'all',
      searchQuery: '',
      sortBy: 'featured',
    });
    assert.equal(coursesOnly.length, INITIAL_PRODUCTS.length);
    assert.ok(coursesOnly.every((p) => p.type === 'course'));

    const booksOnly = filterAndSortCatalog(mixedCatalog, {
      collection: 'books',
      category: 'All',
      priceTier: 'all',
      level: 'all',
      searchQuery: '',
      sortBy: 'featured',
    });
    assert.equal(booksOnly.length, 1);
    assert.equal(booksOnly[0].id, 'book-test-python');

    const storybooksOnly = filterAndSortCatalog(mixedCatalog, {
      collection: 'storybooks',
      category: 'All',
      priceTier: 'all',
      level: 'all',
      searchQuery: '',
      sortBy: 'featured',
    });
    assert.equal(storybooksOnly.length, 0);
  });

  it('filters by search query across title, category, language, and instructor', () => {
    const telugu = filterAndSortCatalog(INITIAL_PRODUCTS, {
      collection: 'all',
      category: 'All',
      priceTier: 'all',
      level: 'all',
      searchQuery: 'Telugu',
      sortBy: 'featured',
    });
    assert.ok(telugu.length >= 2);
    assert.ok(telugu.every((p) => p.language.toLowerCase().includes('telugu')));

    const none = filterAndSortCatalog(INITIAL_PRODUCTS, {
      collection: 'all',
      category: 'All',
      priceTier: 'all',
      level: 'all',
      searchQuery: 'zzznonexistentcourse',
      sortBy: 'featured',
    });
    assert.equal(none.length, 0);
  });

  it('sorts by price ascending and descending accurately', () => {
    const asc = filterAndSortCatalog(INITIAL_PRODUCTS, {
      collection: 'courses',
      category: 'All',
      priceTier: 'all',
      level: 'all',
      searchQuery: '',
      sortBy: 'price-asc',
    });
    assert.ok(asc[0].priceInr <= asc[asc.length - 1].priceInr);

    const desc = filterAndSortCatalog(INITIAL_PRODUCTS, {
      collection: 'courses',
      category: 'All',
      priceTier: 'all',
      level: 'all',
      searchQuery: '',
      sortBy: 'price-desc',
    });
    assert.ok(desc[0].priceInr >= desc[desc.length - 1].priceInr);
  });
});

describe('groupLessonsByModule and parseSyllabusSummary', () => {
  it('groups course lessons by module title and sums duration minutes', () => {
    const pythonLessons = INITIAL_LESSONS.filter((l) => l.courseId === 'course-python-mastery');
    const grouped = groupLessonsByModule(pythonLessons);
    assert.equal(grouped.length, 2);
    assert.equal(grouped[0].lessons.length, 2);
    assert.equal(grouped[0].totalMinutes, 18 + 34);
    assert.equal(grouped[1].lessons.length, 1);
    assert.equal(grouped[1].totalMinutes, 42);
  });

  it('parses real syllabusSummary segments into labelled modules', () => {
    const items = parseSyllabusSummary(INITIAL_COURSE_DETAILS['course-python-mastery'].syllabusSummary);
    assert.equal(items.length, 4);
    assert.equal(items[0].label, 'Module 1');
    assert.ok(items[0].detail.includes('Python Runtime'));
  });
});

describe('getResumeLessonForCourse', () => {
  const pythonLessons = INITIAL_LESSONS.filter((l) => l.courseId === 'course-python-mastery');

  it('returns null when no real progress is saved', () => {
    assert.equal(getResumeLessonForCourse('course-python-mastery', pythonLessons, {}), null);
  });

  it('returns the next incomplete lesson after a completed lesson', () => {
    const resume = getResumeLessonForCourse('course-python-mastery', pythonLessons, {
      'lesson-py-1': {
        lessonId: 'lesson-py-1',
        courseId: 'course-python-mastery',
        completed: true,
        watchedSeconds: 1080,
      },
    });
    assert.equal(resume?.id, 'lesson-py-2');
  });

  it('prefers an actively in-progress lesson with watchedSeconds > 0', () => {
    const resume = getResumeLessonForCourse('course-python-mastery', pythonLessons, {
      'lesson-py-1': {
        lessonId: 'lesson-py-1',
        courseId: 'course-python-mastery',
        completed: false,
        watchedSeconds: 245,
      },
    });
    assert.equal(resume?.id, 'lesson-py-1');
  });
});

describe('classifyVerificationOutcome', () => {
  it('distinguishes confirmed, pending, and failed outcomes', () => {
    assert.equal(classifyVerificationOutcome({ ok: true, verified: true }), 'confirmed');
    assert.equal(
      classifyVerificationOutcome({ ok: false, verified: false, cashfreeOrderStatus: 'ACTIVE' }),
      'pending'
    );
    assert.equal(
      classifyVerificationOutcome({ ok: false, verified: false, cashfreeOrderStatus: 'EXPIRED' }),
      'failed'
    );
    assert.equal(
      classifyVerificationOutcome({ ok: false, verified: false, cashfreeOrderStatus: 'USER_DROPPED' }),
      'failed'
    );
  });
});
