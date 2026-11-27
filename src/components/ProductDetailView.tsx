import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Play,
  Lock,
  CheckCircle2,
  Heart,
  ShoppingBag,
  BookOpen,
  Truck,
  Download,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { CatalogProduct, CourseLesson } from '../utils/commerceRules';
import type { CourseCurriculumDetails } from '../data/sampleCatalog';
import type { LessonProgressRecord } from './UserDashboardView';
import { CoverArtwork, formatCleanTitle } from './CoverArtwork';
import { getClientAuthHeaders } from '../utils/apiAuth';
import {
  getCollectionLabel,
  getProductFormatLabel,
  getResumeLessonForCourse,
  groupLessonsByModule,
  parseSyllabusSummary,
} from '../utils/catalogHelpers';

interface ProductDetailViewProps {
  product: CatalogProduct;
  courseDetails?: CourseCurriculumDetails;
  lessons: CourseLesson[];
  isEntitled: boolean;
  isWishlisted: boolean;
  progressByLessonId: Record<string, LessonProgressRecord>;
  onBack: () => void;
  onAddToCart: (product: CatalogProduct) => void;
  onBuyNow?: (product: CatalogProduct) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenCoursePlayer: (productId: string, lessonId?: string) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  courseDetails,
  lessons,
  isEntitled,
  isWishlisted,
  progressByLessonId,
  onBack,
  onAddToCart,
  onBuyNow,
  onToggleWishlist,
  onOpenCoursePlayer,
}) => {
  const isCourse = product.type === 'course';
  const cleanTitle = formatCleanTitle(product.title);

  const courseLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.courseId === product.id)
        .sort((a, b) => a.orderIndex - b.orderIndex),
    [lessons, product.id]
  );

  const moduleGroups = useMemo(() => groupLessonsByModule(courseLessons), [courseLessons]);
  const syllabusOutline = useMemo(
    () => parseSyllabusSummary(courseDetails?.syllabusSummary),
    [courseDetails?.syllabusSummary]
  );
  const resumeLesson = useMemo(
    () =>
      isCourse && isEntitled
        ? getResumeLessonForCourse(product.id, courseLessons, progressByLessonId)
        : null,
    [isCourse, isEntitled, product.id, courseLessons, progressByLessonId]
  );

  const freePreviewLesson = courseLessons.find((l) => l.isFreePreview) || courseLessons[0];
  const [activePreviewLesson, setActivePreviewLesson] = useState<CourseLesson | undefined>(
    freePreviewLesson
  );
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [lockedLessonNotice, setLockedLessonNotice] = useState<string | null>(null);
  const [resolvedLessonPlaybackUrl, setResolvedLessonPlaybackUrl] = useState<string>('');

  useEffect(() => {
    setActivePreviewLesson(courseLessons.find((l) => l.isFreePreview) || courseLessons[0]);
    setLockedLessonNotice(null);
    const initialOpen: Record<string, boolean> = {};
    moduleGroups.forEach((group, idx) => {
      initialOpen[group.moduleTitle] = idx === 0;
    });
    setExpandedModules(initialOpen);
  }, [product.id, courseLessons, moduleGroups]);

  const requiresPhysicalDelivery =
    product.format === 'physical_book' || product.format === 'hybrid_book';
  const includesDigitalDownload =
    product.format === 'digital_book' || product.format === 'hybrid_book';

  useEffect(() => {
    let cancelled = false;
    const resolveVideoUrl = async () => {
      if (!isCourse || !activePreviewLesson) {
        setResolvedLessonPlaybackUrl('');
        return;
      }

      if (activePreviewLesson.isFreePreview) {
        setResolvedLessonPlaybackUrl(
          activePreviewLesson.videoStoragePath.startsWith('http')
            ? activePreviewLesson.videoStoragePath
            : product.previewVideoUrl ||
                'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
        );
        return;
      }

      if (!isEntitled) {
        setResolvedLessonPlaybackUrl('');
        return;
      }

      try {
        const authHeaders = await getClientAuthHeaders();
        const res = await fetch('/api/content/signed-url', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            productId: product.id,
            lessonId: activePreviewLesson.id,
          }),
        });
        const data = await res.json();
        if (!cancelled && res.ok && data.signedUrl) {
          setResolvedLessonPlaybackUrl(data.signedUrl);
        } else if (!cancelled) {
          setResolvedLessonPlaybackUrl('');
          setLockedLessonNotice(
            data?.error || 'Server entitlement verification is required to play this recording.'
          );
        }
      } catch {
        if (!cancelled) {
          setResolvedLessonPlaybackUrl('');
        }
      }
    };

    resolveVideoUrl();
    return () => {
      cancelled = true;
    };
  }, [
    isCourse,
    activePreviewLesson?.id,
    activePreviewLesson?.isFreePreview,
    isEntitled,
    product.id,
    product.previewVideoUrl,
  ]);

  const formatLabel = getProductFormatLabel(product);
  const collectionLabel = getCollectionLabel(product.type);

  const toggleModule = (moduleTitle: string) => {
    setExpandedModules((prev) => ({ ...prev, [moduleTitle]: !prev[moduleTitle] }));
  };

  /* -------------------------------------------------------------------------- */
  /* BOOK & STORYBOOK DETAIL LAYOUT                                             */
  /* -------------------------------------------------------------------------- */
  if (!isCourse) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#52647A] hover:text-[#10243E] mb-6 min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to catalogue</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Portrait Book Cover in Original Proportions */}
          <div className="lg:col-span-5">
            <div className="bg-[#F3EDE2] border border-[#E4DCCD] rounded-xl overflow-hidden aspect-[3/4] max-w-sm mx-auto lg:max-w-none">
              <CoverArtwork product={product} className="w-full h-full" />
            </div>
          </div>

          {/* Book Title, Author, Format, Price & Purchase Module */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3 border-b border-[#E4DCCD] pb-6">
              <p className="text-xs text-[#52647A]">
                <span>{collectionLabel}</span>
                <span aria-hidden="true"> · </span>
                <span>{product.category}</span>
                <span aria-hidden="true"> · </span>
                <span>{formatLabel}</span>
              </p>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#10243E] leading-tight">
                {cleanTitle}
              </h1>

              <p className="text-sm text-[#2C3E55]">
                By <span className="font-semibold text-[#10243E]">{product.authorOrInstructor}</span>
              </p>

              <p className="text-sm sm:text-base text-[#2C3E55] leading-relaxed pt-1">
                {product.shortDescription}
              </p>
            </div>

            {/* Price & Main Purchase Actions */}
            <div className="bg-white border border-[#E4DCCD] rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <span className="text-xs text-[#52647A] block">Price (INR)</span>
                  <span className="font-mono-tabular text-3xl font-semibold text-[#10243E] mt-0.5 block">
                    ₹{product.priceInr.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="text-xs font-medium">
                  {requiresPhysicalDelivery ? (
                    <span className={product.stock > 0 ? 'text-[#166534]' : 'text-[#991B1B]'}>
                      {product.stock > 0 ? `In stock (${product.stock} available)` : 'Out of stock'}
                    </span>
                  ) : (
                    <span className="text-[#166534]">Digital edition available immediately</span>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                {isEntitled && includesDigitalDownload ? (
                  <button
                    type="button"
                    onClick={() => onOpenCoursePlayer(product.id)}
                    className="flex-1 min-h-[46px] px-5 py-3 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Open in My Learning</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={requiresPhysicalDelivery && product.stock <= 0}
                      onClick={() => {
                        if (onBuyNow) {
                          onBuyNow(product);
                        } else {
                          onAddToCart(product);
                        }
                      }}
                      className="flex-1 min-h-[46px] px-5 py-3 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50"
                    >
                      {requiresPhysicalDelivery && product.stock <= 0
                        ? 'Currently out of stock'
                        : `Buy now — ₹${product.priceInr.toLocaleString('en-IN')}`}
                    </button>
                    <button
                      type="button"
                      disabled={requiresPhysicalDelivery && product.stock <= 0}
                      onClick={() => onAddToCart(product)}
                      className="sm:w-auto min-h-[46px] px-5 py-3 bg-white hover:bg-[#F3EDE2] text-[#10243E] border border-[#C9BFA9] text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add to cart</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={isWishlisted ? `Remove ${cleanTitle} from saved list` : `Save ${cleanTitle}`}
                  className="min-h-[46px] px-4 py-3 bg-white hover:bg-[#F3EDE2] text-[#10243E] border border-[#C9BFA9] text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isWishlisted ? 'fill-[#991B1B] text-[#991B1B]' : 'text-[#52647A]'
                    }`}
                  />
                  <span>{isWishlisted ? 'Saved' : 'Save'}</span>
                </button>
              </div>
            </div>

            {/* What you receive — factual product details only */}
            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#10243E]">
                What you receive
              </h2>
              <p className="text-sm sm:text-base text-[#2C3E55] leading-relaxed">
                {product.description}
              </p>

              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#E4DCCD] text-xs">
                <div>
                  <dt className="text-[#52647A]">Author</dt>
                  <dd className="font-semibold text-[#10243E] mt-1">{product.authorOrInstructor}</dd>
                </div>
                <div>
                  <dt className="text-[#52647A]">Format</dt>
                  <dd className="font-semibold text-[#10243E] mt-1">{formatLabel}</dd>
                </div>
                <div>
                  <dt className="text-[#52647A]">Language</dt>
                  <dd className="font-semibold text-[#10243E] mt-1">{product.language}</dd>
                </div>
                <div>
                  <dt className="text-[#52647A]">Length / Edition</dt>
                  <dd className="font-semibold text-[#10243E] mt-1 font-mono-tabular">
                    {product.duration}
                  </dd>
                </div>
              </dl>

              {/* Delivery or Download — shown strictly where applicable */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {requiresPhysicalDelivery && (
                  <div className="p-4 rounded-xl bg-white border border-[#E4DCCD] space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#10243E]">
                      <Truck className="w-4 h-4 text-[#0F6B6E]" />
                      <span>Delivery information</span>
                    </div>
                    <p className="text-xs text-[#2C3E55] leading-relaxed">
                      Shipped across India to the delivery address provided at checkout. Orders of ₹999 or more qualify for free shipping; orders below ₹999 carry a ₹79 shipping charge.
                    </p>
                  </div>
                )}

                {includesDigitalDownload && (
                  <div className="p-4 rounded-xl bg-white border border-[#E4DCCD] space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#10243E]">
                      <Download className="w-4 h-4 text-[#0F6B6E]" />
                      <span>Digital download</span>
                    </div>
                    <p className="text-xs text-[#2C3E55] leading-relaxed">
                      Your licensed digital edition becomes available to download inside My Learning immediately after payment verification.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* RECORDED COURSE DETAIL LAYOUT                                              */
  /* -------------------------------------------------------------------------- */
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#52647A] hover:text-[#10243E] mb-6 min-h-[44px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to catalogue</span>
      </button>

      {/* Top Summary: Title, Price & Main Action near the top */}
      <div className="bg-white border border-[#E4DCCD] rounded-xl p-5 sm:p-8 mb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs text-[#52647A]">
              <span>{collectionLabel}</span>
              <span aria-hidden="true"> · </span>
              <span>{product.category}</span>
              <span aria-hidden="true"> · </span>
              <span>{product.level}</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-semibold text-[#10243E] leading-tight">
              {cleanTitle}
            </h1>
            <p className="text-sm sm:text-base text-[#2C3E55] leading-relaxed">
              {product.shortDescription}
            </p>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs text-[#52647A]">
              <div>
                <dt className="inline">Instructor: </dt>
                <dd className="inline font-semibold text-[#10243E]">{product.authorOrInstructor}</dd>
              </div>
              <div>
                <dt className="inline">Language: </dt>
                <dd className="inline font-semibold text-[#10243E]">{product.language}</dd>
              </div>
              <div>
                <dt className="inline">Duration: </dt>
                <dd className="inline font-semibold text-[#10243E] font-mono-tabular">
                  {product.duration}
                </dd>
              </div>
              <div>
                <dt className="inline">Format: </dt>
                <dd className="inline font-semibold text-[#10243E]">{product.coverType}</dd>
              </div>
            </dl>
          </div>

          {/* Contiguous Purchase / Open Course Box */}
          <div className="lg:col-span-5 bg-[#FAF7F2] border border-[#E4DCCD] rounded-xl p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <span className="text-xs text-[#52647A] block">Course fee (INR)</span>
                <span className="font-mono-tabular text-3xl font-semibold text-[#10243E] mt-0.5 block">
                  ₹{product.priceInr.toLocaleString('en-IN')}
                </span>
              </div>
              <span className="text-xs font-medium text-[#166534]">
                {isEntitled ? 'In your library' : 'Online recorded access'}
              </span>
            </div>

            {isEntitled ? (
              <button
                type="button"
                onClick={() => onOpenCoursePlayer(product.id, resumeLesson?.id)}
                className="w-full min-h-[46px] py-3 px-4 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{resumeLesson ? 'Continue learning' : 'Open course'}</span>
              </button>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (onBuyNow) {
                      onBuyNow(product);
                    } else {
                      onAddToCart(product);
                    }
                  }}
                  className="w-full min-h-[46px] py-3 px-4 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  <span>Enroll now — ₹{product.priceInr.toLocaleString('en-IN')}</span>
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onAddToCart(product)}
                    className="min-h-[44px] py-2.5 px-3 bg-white hover:bg-[#F3EDE2] text-[#10243E] border border-[#C9BFA9] text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Add to cart</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    className="min-h-[44px] py-2.5 px-3 bg-white hover:bg-[#F3EDE2] text-[#10243E] border border-[#C9BFA9] text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        isWishlisted ? 'fill-[#991B1B] text-[#991B1B]' : 'text-[#52647A]'
                      }`}
                    />
                    <span>{isWishlisted ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
              </div>
            )}

            <p className="text-xs text-[#52647A] leading-relaxed">
              Includes all recorded video lessons listed below and accompanying lesson notes inside My Learning after verified payment.
            </p>
          </div>
        </div>
      </div>

      {/* Main Detail Content: Preview Video + Outcomes + Expandable Syllabus */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* Preview / Lesson Video Stage */}
          <section aria-labelledby="preview-heading" className="bg-white border border-[#E4DCCD] rounded-xl overflow-hidden">
            {activePreviewLesson ? (
              <div>
                <div className="px-5 py-3.5 bg-[#10243E] text-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Play className="w-3.5 h-3.5 text-[#59B4B8] shrink-0" />
                    <span id="preview-heading" className="font-semibold truncate">
                      {activePreviewLesson.isFreePreview ? 'Free preview: ' : ''}
                      {activePreviewLesson.title}
                    </span>
                  </div>
                  <span className="font-mono-tabular text-[#D9E2EC] shrink-0">
                    {activePreviewLesson.durationMinutes} min
                  </span>
                </div>
                <div className="aspect-video bg-[#0B1728] relative">
                  {resolvedLessonPlaybackUrl ? (
                    <video
                      key={`${activePreviewLesson.id}-${resolvedLessonPlaybackUrl}`}
                      controls
                      preload="metadata"
                      className="w-full h-full object-contain"
                      src={resolvedLessonPlaybackUrl}
                    >
                      Your browser does not support HTML5 video playback.
                    </video>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#D9E2EC] p-6 text-center">
                      Select a free preview lesson below or purchase this course to play protected recordings.
                    </div>
                  )}
                </div>
                {activePreviewLesson.notes && (
                  <div className="p-4 sm:p-5 bg-[#FAF7F2] border-t border-[#E4DCCD] text-xs sm:text-sm text-[#2C3E55] leading-relaxed">
                    <strong className="text-[#10243E]">Lesson notes:</strong>{' '}
                    {activePreviewLesson.notes}
                  </div>
                )}
              </div>
            ) : (
              <div className="aspect-[16/10]">
                <CoverArtwork product={product} className="w-full h-full" />
              </div>
            )}
          </section>

          {/* Course Overview & What You Will Learn (strictly from real catalog & syllabus data) */}
          <section className="bg-white border border-[#E4DCCD] rounded-xl p-6 space-y-5">
            <div className="space-y-2.5">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#10243E]">
                About this course
              </h2>
              <p className="text-sm sm:text-base text-[#2C3E55] leading-relaxed">
                {courseDetails?.introduction || product.description}
              </p>
              {courseDetails?.introduction &&
                product.description &&
                courseDetails.introduction !== product.description && (
                  <p className="text-sm text-[#2C3E55] leading-relaxed">
                    {product.description}
                  </p>
                )}
            </div>

            {syllabusOutline.length > 0 && (
              <div className="pt-5 border-t border-[#E4DCCD] space-y-3">
                <h3 className="font-display text-lg font-semibold text-[#10243E]">
                  Topics covered in this curriculum
                </h3>
                <ul className="space-y-2.5">
                  {syllabusOutline.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-[#2C3E55]">
                      <CheckCircle2 className="w-4 h-4 text-[#0F6B6E] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#10243E]">{item.label}:</strong> {item.detail}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Right 5 Columns: Expandable Syllabus & Recorded Lessons */}
        <section
          aria-labelledby="syllabus-heading"
          className="lg:col-span-5 bg-white border border-[#E4DCCD] rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2 id="syllabus-heading" className="font-display text-xl font-semibold text-[#10243E]">
              Course syllabus
            </h2>
            <p className="text-xs text-[#52647A]">
              {moduleGroups.length} {moduleGroups.length === 1 ? 'module' : 'modules'} ·{' '}
              {courseLessons.length} recorded {courseLessons.length === 1 ? 'lesson' : 'lessons'} ·
              Free preview lessons are open without signing in
            </p>
          </div>

          {lockedLessonNotice && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] leading-relaxed"
            >
              {lockedLessonNotice}
            </div>
          )}

          {moduleGroups.length === 0 ? (
            <p className="text-sm text-[#52647A] py-4">
              Detailed lesson recordings for this course are listed upon publication.
            </p>
          ) : (
            <div className="divide-y divide-[#E4DCCD] border border-[#E4DCCD] rounded-lg overflow-hidden">
              {moduleGroups.map((group) => {
                const isExpanded = Boolean(expandedModules[group.moduleTitle]);
                return (
                  <div key={group.moduleTitle} className="bg-white">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleModule(group.moduleTitle)}
                      className="w-full px-4 py-3.5 bg-[#FAF7F2] hover:bg-[#F3EDE2] text-left flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#10243E] leading-snug">
                          {group.moduleTitle}
                        </p>
                        <p className="text-xs text-[#52647A] mt-0.5 font-mono-tabular">
                          {group.lessons.length}{' '}
                          {group.lessons.length === 1 ? 'lesson' : 'lessons'} · {group.totalMinutes}{' '}
                          min
                        </p>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[#52647A] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#52647A] shrink-0" />
                      )}
                    </button>

                    {isExpanded && (
                      <ul className="divide-y divide-[#EFE9DC]">
                        {group.lessons.map((lesson) => {
                          const canPlay = lesson.isFreePreview || isEntitled;
                          const isSelected = activePreviewLesson?.id === lesson.id;
                          return (
                            <li
                              key={lesson.id}
                              className={`p-4 space-y-2.5 transition-colors ${
                                isSelected ? 'bg-[#E6F3F3]/45' : 'bg-white'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[#10243E] leading-snug">
                                    {lesson.title}
                                  </p>
                                  <p className="text-xs text-[#52647A] mt-1">
                                    <span className="font-mono-tabular">
                                      {lesson.durationMinutes} min
                                    </span>
                                    <span aria-hidden="true"> · </span>
                                    <span>
                                      {lesson.isFreePreview
                                        ? 'Free preview'
                                        : isEntitled
                                        ? 'Included in your account'
                                        : 'Enrolled students'}
                                    </span>
                                  </p>
                                </div>
                              </div>

                              {lesson.notes && (
                                <p className="text-xs text-[#52647A] leading-relaxed">
                                  {lesson.notes}
                                </p>
                              )}

                              <div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (canPlay) {
                                      setLockedLessonNotice(null);
                                      setActivePreviewLesson(lesson);
                                      window.scrollTo({ top: 0, behavior: 'smooth' });
                                    } else {
                                      setLockedLessonNotice(
                                        `"${lesson.title}" is available after enrolling in this course.`
                                      );
                                    }
                                  }}
                                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                                    canPlay
                                      ? 'bg-[#0F6B6E] hover:bg-[#0B5558] text-white'
                                      : 'bg-[#F3EDE2] text-[#52647A] hover:bg-[#E7DEC9]'
                                  }`}
                                >
                                  {canPlay ? (
                                    <>
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                      <span>
                                        {lesson.isFreePreview ? 'Watch preview' : 'Play lesson'}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>Locked until enrolled</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {!isEntitled && (
            <div className="pt-2 flex items-center gap-2 text-xs text-[#52647A]">
              <BookOpen className="w-4 h-4 text-[#0F6B6E] shrink-0" />
              <span>
                One-time fee in INR ({formatLabel}). Access unlocks in My Learning after Cashfree payment verification.
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
