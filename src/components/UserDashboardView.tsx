import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  CheckCircle2,
  Download,
  Package,
  Heart,
  User,
  LogOut,
  MailCheck,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  BookOpen,
  Clock,
  XCircle,
  ArrowRight,
  MapPin,
  Trash2,
} from 'lucide-react';
import {
  auth,
  db,
  doc,
  setDoc,
  sendEmailVerification,
  updateProfile,
} from '../firebase';
import type { CatalogProduct, CourseLesson } from '../utils/commerceRules';
import type { ActiveUserSession } from './AuthModal';
import type { SavedAddressRecord } from './CartCheckoutView';
import { CoverArtwork, formatCleanTitle } from './CoverArtwork';
import { getClientAuthHeaders, getClientAuthPayload } from '../utils/apiAuth';
import {
  getProductFormatLabel,
  getResumeLessonForCourse,
  groupLessonsByModule,
} from '../utils/catalogHelpers';

export interface UserOrderSummary {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  totalAmountInr: number;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
  shipmentStatus: 'not_applicable' | 'processing' | 'packed' | 'shipped' | 'delivered';
  paymentReference?: string;
  hasPhysicalItems: boolean;
  shippingAddressSummary: string;
  itemSummary: string;
  createdAt: string;
}

export interface UserEntitlementSummary {
  id: string;
  userId: string;
  productId: string;
  productType: 'course' | 'book' | 'storybook';
  orderId: string;
  downloadPath: string;
  grantedAt: string;
}

export interface LessonProgressRecord {
  lessonId: string;
  courseId: string;
  completed: boolean;
  watchedSeconds: number;
}

export type DashboardTabId = 'courses' | 'books' | 'orders' | 'wishlist' | 'profile';

interface UserDashboardViewProps {
  user: ActiveUserSession;
  products: CatalogProduct[];
  lessons: CourseLesson[];
  orders: UserOrderSummary[];
  entitlements: UserEntitlementSummary[];
  wishlistIds: string[];
  addresses: SavedAddressRecord[];
  progressByLessonId: Record<string, LessonProgressRecord>;
  initialTab?: DashboardTabId;
  initialCourseId?: string | null;
  initialLessonId?: string | null;
  onUpdateProfile: (name: string, phone: string) => void;
  onRefreshSession?: () => Promise<void>;
  onRefreshLibrary?: () => Promise<void>;
  onToggleLessonCompleted: (courseId: string, lessonId: string, watchedSeconds: number) => void;
  onUpdateLessonProgress?: (
    courseId: string,
    lessonId: string,
    watchedSeconds: number,
    completed?: boolean
  ) => void;
  onSaveAddress: (addr: Omit<SavedAddressRecord, 'id' | 'userId'>) => SavedAddressRecord;
  onDeleteAddress: (id: string) => void;
  onRemoveWishlist: (productId: string) => void;
  onAddToCart: (product: CatalogProduct) => void;
  onBrowseCatalog?: () => void;
  onLogout: () => void;
}

export const UserDashboardView: React.FC<UserDashboardViewProps> = ({
  user,
  products,
  lessons,
  orders,
  entitlements,
  wishlistIds,
  addresses,
  progressByLessonId,
  initialTab = 'courses',
  initialCourseId,
  initialLessonId,
  onUpdateProfile,
  onRefreshSession,
  onRefreshLibrary,
  onToggleLessonCompleted,
  onUpdateLessonProgress,
  onSaveAddress,
  onDeleteAddress,
  onRemoveWishlist,
  onAddToCart,
  onBrowseCatalog,
  onLogout,
}) => {
  const entitledProductIds = useMemo(
    () => new Set(entitlements.map((e) => e.productId)),
    [entitlements]
  );

  const myCourses = useMemo(
    () => products.filter((p) => p.type === 'course' && entitledProductIds.has(p.id)),
    [products, entitledProductIds]
  );

  const myDigitalBooks = useMemo(
    () =>
      products.filter(
        (p) =>
          (p.type === 'book' || p.type === 'storybook') &&
          (p.format === 'digital_book' || p.format === 'hybrid_book') &&
          entitledProductIds.has(p.id)
      ),
    [products, entitledProductIds]
  );

  const [activeTab, setActiveTab] = useState<DashboardTabId>(initialTab);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourseId || myCourses[0]?.id || ''
  );

  const activeCourse = useMemo(
    () => myCourses.find((c) => c.id === selectedCourseId) || myCourses[0] || null,
    [myCourses, selectedCourseId]
  );

  const activeCourseLessons = useMemo(
    () =>
      activeCourse
        ? lessons
            .filter((l) => l.courseId === activeCourse.id)
            .sort((a, b) => a.orderIndex - b.orderIndex)
        : [],
    [activeCourse, lessons]
  );

  const activeModules = useMemo(
    () => groupLessonsByModule(activeCourseLessons),
    [activeCourseLessons]
  );

  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    initialLessonId || activeCourseLessons[0]?.id || ''
  );

  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});
  const [signedLessonVideoUrl, setSignedLessonVideoUrl] = useState<string>('');
  const [loadingLessonStream, setLoadingLessonStream] = useState(false);
  const [videoAccessError, setVideoAccessError] = useState<string | null>(null);
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  const [profileName, setProfileName] = useState(user.name);
  const [profilePhone, setProfilePhone] = useState(user.phone);
  const [profileSavedToast, setProfileSavedToast] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState<string | null>(null);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);

  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrName, setAddrName] = useState(user.name);
  const [addrPhone, setAddrPhone] = useState(user.phone || '');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');

  const lastProgressSaveRef = useRef<number>(0);

  // Sync incoming navigation targets (e.g., Open Course or View Order)
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialCourseId && myCourses.some((c) => c.id === initialCourseId)) {
      setSelectedCourseId(initialCourseId);
    } else if (!selectedCourseId && myCourses[0]) {
      setSelectedCourseId(myCourses[0].id);
    }
  }, [initialCourseId, myCourses]);

  useEffect(() => {
    if (
      initialLessonId &&
      activeCourseLessons.some((l) => l.id === initialLessonId)
    ) {
      setSelectedLessonId(initialLessonId);
      return;
    }
    if (
      activeCourseLessons.length > 0 &&
      !activeCourseLessons.some((l) => l.id === selectedLessonId)
    ) {
      setSelectedLessonId(activeCourseLessons[0].id);
    }
  }, [initialLessonId, activeCourse?.id, activeCourseLessons]);

  // Expand all modules by default when switching courses so lessons are immediately scannable
  useEffect(() => {
    const initial: Record<string, boolean> = {};
    for (const mod of activeModules) {
      initial[mod.moduleTitle] = true;
    }
    setOpenModules(initial);
  }, [activeCourse?.id, activeModules.length]);

  const currentLesson =
    activeCourseLessons.find((l) => l.id === selectedLessonId) || activeCourseLessons[0] || null;

  // Protected media check for every selected lesson
  useEffect(() => {
    let cancelled = false;
    const fetchAuthorizedLessonStream = async () => {
      if (!activeCourse || !currentLesson) {
        setSignedLessonVideoUrl('');
        setLoadingLessonStream(false);
        return;
      }
      setLoadingLessonStream(true);
      setVideoAccessError(null);
      try {
        const authHeaders = await getClientAuthHeaders(user);
        const res = await fetch('/api/content/signed-url', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            productId: activeCourse.id,
            lessonId: currentLesson.id,
          }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.signedUrl) {
          setSignedLessonVideoUrl('');
          setVideoAccessError(
            data?.error || 'Server entitlement verification is required to play this lesson.'
          );
          return;
        }
        setSignedLessonVideoUrl(data.signedUrl);
      } catch {
        if (!cancelled) {
          setSignedLessonVideoUrl('');
          setVideoAccessError('Unable to verify course access with the server right now.');
        }
      } finally {
        if (!cancelled) {
          setLoadingLessonStream(false);
        }
      }
    };
    fetchAuthorizedLessonStream();
    return () => {
      cancelled = true;
    };
  }, [activeCourse?.id, currentLesson?.id, user.uid]);

  const handleSelectCourse = (courseId: string, targetLessonId?: string) => {
    setSelectedCourseId(courseId);
    const courseLessons = lessons
      .filter((l) => l.courseId === courseId)
      .sort((a, b) => a.orderIndex - b.orderIndex);
    if (targetLessonId && courseLessons.some((l) => l.id === targetLessonId)) {
      setSelectedLessonId(targetLessonId);
    } else if (courseLessons[0]) {
      setSelectedLessonId(courseLessons[0].id);
    }
    setActiveTab('courses');
  };

  const handleSendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    setSendingVerification(true);
    setVerificationFeedback(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setVerificationFeedback(
        `Verification email sent to ${user.email}. Click the link in your inbox, then select "Refresh status".`
      );
    } catch (err) {
      setVerificationFeedback(
        err instanceof Error ? err.message : 'Unable to send verification email right now.'
      );
    } finally {
      setSendingVerification(false);
    }
  };

  const handleRefreshVerificationStatus = async () => {
    if (!auth.currentUser) return;
    setSendingVerification(true);
    setVerificationFeedback(null);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      if (onRefreshSession) {
        await onRefreshSession();
      }
      setVerificationFeedback(
        auth.currentUser.emailVerified
          ? 'Your email address is now verified.'
          : 'Email is not verified yet. Please check your inbox and spam folder.'
      );
    } catch {
      setVerificationFeedback('Could not refresh verification status.');
    } finally {
      setSendingVerification(false);
    }
  };

  const handleBookDownload = async (book: CatalogProduct) => {
    setDownloadStatus(`Preparing download for "${formatCleanTitle(book.title)}"...`);
    try {
      const authHeaders = await getClientAuthHeaders(user);
      const authPayload = await getClientAuthPayload(user);
      const res = await fetch('/api/content/signed-url', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          ...authPayload,
          productId: book.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.signedUrl) {
        setDownloadStatus(data.error || 'Could not generate download link.');
        return;
      }
      setDownloadStatus(`Download started for "${formatCleanTitle(book.title)}".`);
      const link = document.createElement('a');
      link.href = data.signedUrl;
      link.download = `${book.slug}-satya-education.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setDownloadStatus(err instanceof Error ? err.message : 'Download error.');
    }
  };

  const handleRefreshOrders = async () => {
    if (!onRefreshLibrary) return;
    setRefreshingOrders(true);
    try {
      await onRefreshLibrary();
    } finally {
      setRefreshingOrders(false);
    }
  };

  const tabItems: Array<{ id: DashboardTabId; label: string }> = [
    { id: 'courses', label: `My Courses (${myCourses.length})` },
    ...(myDigitalBooks.length > 0
      ? [{ id: 'books' as const, label: `My Books (${myDigitalBooks.length})` }]
      : []),
    { id: 'orders', label: `Orders (${orders.length})` },
    { id: 'wishlist', label: `Wishlist (${wishlistIds.length})` },
    { id: 'profile', label: 'Profile' },
  ];

  const renderOrderStatus = (status: UserOrderSummary['paymentStatus']) => {
    if (status === 'paid') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[#166534] font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Confirmed</span>
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[#92400E] font-semibold">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Pending verification</span>
        </span>
      );
    }
    if (status === 'failed' || status === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[#991B1B] font-semibold">
          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{status === 'failed' ? 'Payment failed' : 'Cancelled'}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-[#52647A] font-semibold">
        <span>Refunded</span>
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* Editorial Student Header */}
      <div className="bg-white border border-[#E4DCCD] rounded-lg p-5 sm:p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
            My Learning
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E] mt-1 leading-tight break-words">
            {user.name}
          </h1>
          <p className="text-xs sm:text-sm text-[#52647A] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="break-all">{user.email}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{user.role}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                user.emailVerified
                  ? 'text-[#166534] font-semibold'
                  : 'text-[#92400E] font-semibold'
              }
            >
              {user.emailVerified ? 'Email verified' : 'Email unverified'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="px-4 py-2.5 min-h-[44px] sm:min-h-0 border border-[#C9BFA9] bg-[#FAF7F2] hover:bg-[#F3EDE2] text-[#10243E] text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 self-stretch sm:self-auto whitespace-nowrap transition-colors"
        >
          <LogOut className="w-4 h-4 text-[#52647A]" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>

      {/* Email Verification Notice Banner (only when unverified) */}
      {!user.emailVerified && (
        <div className="mb-6 p-4 rounded-lg bg-[#FEF9EC] border border-[#E5C98B] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-[#78350F]">
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-semibold break-all">
                Verify your email address ({user.email})
              </p>
              <p className="text-[#92400E] mt-0.5">
                {verificationFeedback ||
                  'Confirm your email address to secure your student account and order records.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={sendingVerification}
              onClick={handleSendVerificationEmail}
              className="px-3.5 py-2 min-h-[40px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs font-semibold rounded-md disabled:opacity-60 transition-colors"
            >
              Send verification email
            </button>
            <button
              type="button"
              disabled={sendingVerification}
              onClick={handleRefreshVerificationStatus}
              className="px-3.5 py-2 min-h-[40px] bg-white border border-[#C9BFA9] text-[#10243E] text-xs font-semibold rounded-md hover:bg-[#FAF7F2] inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refresh status</span>
            </button>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Student learning sections"
        className="flex items-center gap-1 border-b border-[#E4DCCD] mb-6 sm:mb-8 overflow-x-auto no-scrollbar"
      >
        {tabItems.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'border-[#0F6B6E] text-[#10243E]'
                  : 'border-transparent text-[#52647A] hover:text-[#10243E]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: My Courses & Video Player */}
      {activeTab === 'courses' && (
        <div className="space-y-6">
          {myCourses.length === 0 ? (
            <div className="bg-white border border-[#E4DCCD] rounded-lg p-8 sm:p-12 text-center space-y-4">
              <BookOpen className="w-8 h-8 text-[#52647A] mx-auto" aria-hidden="true" />
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="font-display text-xl font-semibold text-[#10243E]">
                  No purchased courses yet
                </h2>
                <p className="text-sm text-[#52647A] leading-relaxed">
                  After a course order is confirmed, all recorded modules and lessons appear here
                  automatically. If you completed a payment recently, check the Orders tab.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {onBrowseCatalog && (
                  <button
                    type="button"
                    onClick={onBrowseCatalog}
                    className="px-5 py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md transition-colors"
                  >
                    Explore courses
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="px-5 py-2.5 min-h-[44px] bg-white border border-[#10243E] text-[#10243E] hover:bg-[#FAF7F2] text-sm font-semibold rounded-md transition-colors"
                >
                  Check my orders
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Enrolled Courses Quick Shelf (easy course selection & truthful Resume button) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-[#10243E]">
                    Your enrolled courses
                  </h2>
                  <span className="text-xs text-[#52647A] font-mono-tabular">
                    {myCourses.length} {myCourses.length === 1 ? 'course' : 'courses'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myCourses.map((course) => {
                    const courseLessons = lessons
                      .filter((l) => l.courseId === course.id)
                      .sort((a, b) => a.orderIndex - b.orderIndex);
                    const completedCount = courseLessons.filter(
                      (l) => progressByLessonId[l.id]?.completed
                    ).length;
                    const resumeLesson = getResumeLessonForCourse(
                      course.id,
                      courseLessons,
                      progressByLessonId
                    );
                    const isSelected = activeCourse?.id === course.id;

                    return (
                      <div
                        key={course.id}
                        className={`rounded-lg border p-4 transition-colors flex flex-col justify-between gap-3 ${
                          isSelected
                            ? 'bg-white border-[#0F6B6E]'
                            : 'bg-white border-[#E4DCCD] hover:border-[#C9BFA9]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <p className="text-xs font-medium text-[#0F6B6E]">
                            {course.category} · {course.language}
                          </p>
                          <h3 className="font-display text-base font-semibold text-[#10243E] leading-snug">
                            {formatCleanTitle(course.title)}
                          </h3>
                          <p className="text-xs text-[#52647A] font-mono-tabular">
                            {courseLessons.length} lessons
                            {completedCount > 0
                              ? ` · ${completedCount} of ${courseLessons.length} completed`
                              : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E4DCCD]/70">
                          {resumeLesson ? (
                            <button
                              type="button"
                              onClick={() => handleSelectCourse(course.id, resumeLesson.id)}
                              className="px-3.5 py-2 min-h-[40px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Resume lesson</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSelectCourse(course.id)}
                              className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors ${
                                isSelected
                                  ? 'bg-[#10243E] text-white'
                                  : 'bg-[#FAF7F2] border border-[#C9BFA9] text-[#10243E] hover:bg-[#F3EDE2]'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isSelected ? 'Currently open' : 'Open course'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Active Course Player & Module List */}
              {/* Video is FIRST in DOM so mobile shows Video first and Module list below; desktop places them side-by-side */}
              {activeCourse && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Video Column (First on Mobile, Left 8 cols on Desktop) */}
                  <div className="lg:col-span-8 bg-white border border-[#E4DCCD] rounded-lg overflow-hidden">
                    {currentLesson ? (
                      <>
                        <div className="px-4 sm:px-6 py-4 border-b border-[#E4DCCD] bg-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#0F6B6E]">
                              {formatCleanTitle(activeCourse.title)} · {currentLesson.moduleTitle}
                            </p>
                            <h3 className="font-display text-lg sm:text-xl font-semibold text-[#10243E] mt-0.5 leading-snug">
                              {currentLesson.title}
                            </h3>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onToggleLessonCompleted(
                                activeCourse.id,
                                currentLesson.id,
                                currentLesson.durationMinutes * 60
                              )
                            }
                            className={`px-3.5 py-2 min-h-[40px] rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap transition-colors ${
                              progressByLessonId[currentLesson.id]?.completed
                                ? 'bg-[#166534] text-white hover:bg-[#14532D]'
                                : 'bg-white border border-[#C9BFA9] text-[#10243E] hover:bg-[#F3EDE2]'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {progressByLessonId[currentLesson.id]?.completed
                                ? 'Completed'
                                : 'Mark complete'}
                            </span>
                          </button>
                        </div>

                        <div className="aspect-video bg-[#10243E] flex items-center justify-center">
                          {signedLessonVideoUrl ? (
                            <video
                              key={`${currentLesson.id}-${signedLessonVideoUrl}`}
                              controls
                              className="w-full h-full object-contain"
                              src={signedLessonVideoUrl}
                              onTimeUpdate={(e) => {
                                if (!onUpdateLessonProgress) return;
                                const sec = Math.floor(e.currentTarget.currentTime);
                                const now = Date.now();
                                if (sec > 0 && now - lastProgressSaveRef.current >= 5000) {
                                  lastProgressSaveRef.current = now;
                                  onUpdateLessonProgress(activeCourse.id, currentLesson.id, sec, false);
                                }
                              }}
                              onEnded={(e) => {
                                if (!onUpdateLessonProgress) return;
                                const sec = Math.max(
                                  Math.floor(e.currentTarget.duration || currentLesson.durationMinutes * 60),
                                  1
                                );
                                onUpdateLessonProgress(activeCourse.id, currentLesson.id, sec, true);
                              }}
                            >
                              Your browser does not support HTML5 video playback.
                            </video>
                          ) : (
                            <div className="p-6 text-center text-sm text-[#E2E8F0] max-w-md space-y-2">
                              <p>
                                {loadingLessonStream
                                  ? 'Verifying course access and loading lesson stream...'
                                  : videoAccessError ||
                                    'Select a lesson from the module list to start playing.'}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="p-5 sm:p-6 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52647A]">
                            <h4 className="text-sm font-semibold text-[#10243E]">Lesson notes</h4>
                            <span className="font-mono-tabular">
                              Duration: {currentLesson.durationMinutes} min
                            </span>
                          </div>
                          <p className="text-sm text-[#2C3E55] leading-relaxed">
                            {currentLesson.notes}
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="p-8 text-center text-sm text-[#52647A]">
                        No recorded lessons are listed for this course yet.
                      </div>
                    )}
                  </div>

                  {/* Module & Lesson List Column (Below Video on Mobile, Right 4 cols on Desktop) */}
                  <aside
                    aria-label="Course modules and lessons"
                    className="lg:col-span-4 bg-white border border-[#E4DCCD] rounded-lg overflow-hidden"
                  >
                    <div className="px-4 py-3.5 border-b border-[#E4DCCD] bg-[#FAF7F2]">
                      <h3 className="font-display text-base font-semibold text-[#10243E]">
                        Course modules
                      </h3>
                      <p className="text-xs text-[#52647A] mt-0.5">
                        {activeModules.length}{' '}
                        {activeModules.length === 1 ? 'module' : 'modules'} ·{' '}
                        {activeCourseLessons.length} lessons
                      </p>
                    </div>

                    <div className="divide-y divide-[#E4DCCD]">
                      {activeModules.map((mod) => {
                        const isOpen = openModules[mod.moduleTitle] ?? true;
                        const modCompletedCount = mod.lessons.filter(
                          (l) => progressByLessonId[l.id]?.completed
                        ).length;

                        return (
                          <div key={mod.moduleTitle}>
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={() =>
                                setOpenModules((prev) => ({
                                  ...prev,
                                  [mod.moduleTitle]: !isOpen,
                                }))
                              }
                              className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 bg-[#FAF7F2]/60 hover:bg-[#F3EDE2]/60 transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#10243E] leading-snug">
                                  {mod.moduleTitle}
                                </p>
                                <p className="text-[11px] text-[#52647A] font-mono-tabular mt-0.5">
                                  {mod.lessons.length} lessons · {mod.totalMinutes} min
                                  {modCompletedCount > 0
                                    ? ` · ${modCompletedCount}/${mod.lessons.length} done`
                                    : ''}
                                </p>
                              </div>
                              {isOpen ? (
                                <ChevronUp
                                  className="w-4 h-4 text-[#52647A] shrink-0"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronDown
                                  className="w-4 h-4 text-[#52647A] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </button>

                            {isOpen && (
                              <ul className="divide-y divide-[#E4DCCD]/60">
                                {mod.lessons.map((lesson) => {
                                  const prog = progressByLessonId[lesson.id];
                                  const isCompleted = Boolean(prog?.completed);
                                  const isCurrent = currentLesson?.id === lesson.id;

                                  return (
                                    <li key={lesson.id}>
                                      <button
                                        type="button"
                                        onClick={() => setSelectedLessonId(lesson.id)}
                                        aria-current={isCurrent ? 'true' : undefined}
                                        className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 ${
                                          isCurrent
                                            ? 'bg-[#E6F3F3] text-[#10243E]'
                                            : 'bg-white hover:bg-[#FAF7F2] text-[#2C3E55]'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <p
                                            className={`text-xs sm:text-sm leading-snug ${
                                              isCurrent
                                                ? 'font-semibold text-[#10243E]'
                                                : 'font-medium text-[#10243E]'
                                            }`}
                                          >
                                            {lesson.title}
                                          </p>
                                          <p className="text-[11px] text-[#52647A] mt-1 font-mono-tabular">
                                            {lesson.durationMinutes} min
                                            {isCompleted
                                              ? ' · Completed'
                                              : prog && prog.watchedSeconds > 0
                                              ? ' · In progress'
                                              : ''}
                                          </p>
                                        </div>
                                        {isCompleted ? (
                                          <CheckCircle2
                                            className="w-4 h-4 text-[#166534] shrink-0 mt-0.5"
                                            aria-hidden="true"
                                          />
                                        ) : (
                                          <Play
                                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                                              isCurrent ? 'text-[#0F6B6E]' : 'text-[#52647A]'
                                            }`}
                                            aria-hidden="true"
                                          />
                                        )}
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </aside>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB: Digital Books (shown when entitled books exist) */}
      {activeTab === 'books' && (
        <div className="space-y-4">
          {downloadStatus && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-[#E6F3F3] border border-[#B5D7D8] text-xs sm:text-sm text-[#0B4F52]"
            >
              {downloadStatus}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myDigitalBooks.map((book) => (
              <div
                key={book.id}
                className="bg-white border border-[#E4DCCD] rounded-lg p-4 flex items-start gap-4"
              >
                <div className="w-20 aspect-[3/4] shrink-0 rounded overflow-hidden border border-[#E4DCCD]">
                  <CoverArtwork product={book} className="w-full h-full" />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <p className="text-xs text-[#0F6B6E] font-medium">
                    {getProductFormatLabel(book)} · {book.language}
                  </p>
                  <h3 className="font-display text-base font-semibold text-[#10243E] leading-snug">
                    {formatCleanTitle(book.title)}
                  </h3>
                  <p className="text-xs text-[#52647A]">By {book.authorOrInstructor}</p>
                  <button
                    type="button"
                    onClick={() => handleBookDownload(book)}
                    className="px-3.5 py-2 min-h-[40px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download edition</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: Orders */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#10243E]">Order history</h2>
              <p className="text-xs sm:text-sm text-[#52647A] mt-0.5">
                Track payment confirmation, receipts, and access status for your orders.
              </p>
            </div>
            {onRefreshLibrary && (
              <button
                type="button"
                disabled={refreshingOrders}
                onClick={handleRefreshOrders}
                className="px-3.5 py-2 min-h-[40px] bg-white border border-[#C9BFA9] hover:bg-[#FAF7F2] text-[#10243E] text-xs font-semibold rounded-md inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshingOrders ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh status</span>
              </button>
            )}
          </div>

          {orders.length === 0 ? (
            <div className="bg-white border border-[#E4DCCD] rounded-lg p-10 text-center space-y-2">
              <Package className="w-8 h-8 text-[#52647A] mx-auto" aria-hidden="true" />
              <h3 className="font-display text-lg font-semibold text-[#10243E]">No orders found</h3>
              <p className="text-sm text-[#52647A]">
                Orders placed with this account will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => {
                const orderCourseEntitlement = entitlements.find(
                  (e) => e.orderId === ord.id && e.productType === 'course'
                );

                return (
                  <div
                    key={ord.id}
                    className="bg-white border border-[#E4DCCD] rounded-lg p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4DCCD]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-mono-tabular font-semibold text-[#10243E]">
                          Order #{ord.id}
                        </span>
                        <span className="text-[#C9BFA9]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[#52647A]">
                          {new Date(ord.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
                        {renderOrderStatus(ord.paymentStatus)}
                        {ord.hasPhysicalItems && (
                          <>
                            <span className="text-[#C9BFA9]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[#2C3E55] capitalize">
                              Shipment: {ord.shipmentStatus}
                            </span>
                          </>
                        )}
                        <span className="text-[#C9BFA9]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono-tabular text-base font-bold text-[#10243E]">
                          ₹{ord.totalAmountInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <p className="text-sm text-[#10243E] font-medium leading-snug">
                      {ord.itemSummary}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#52647A]">
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        <span>Fulfilment: {ord.shippingAddressSummary}</span>
                        {ord.paymentReference && (
                          <span className="font-mono-tabular">Ref: {ord.paymentReference}</span>
                        )}
                      </div>

                      {ord.paymentStatus === 'paid' && orderCourseEntitlement && (
                        <button
                          type="button"
                          onClick={() => handleSelectCourse(orderCourseEntitlement.productId)}
                          className="px-3.5 py-2 min-h-[38px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Open course</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {ord.paymentStatus === 'pending' && (
                      <p className="text-xs text-[#92400E] bg-[#FEF9EC] border border-[#E5C98B] rounded-md p-3">
                        Payment verification is pending with Cashfree. Once confirmed, course access
                        unlocks automatically in the My Courses tab.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Wishlist */}
      {activeTab === 'wishlist' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {wishlistIds.length === 0 ? (
            <div className="md:col-span-2 bg-white border border-[#E4DCCD] rounded-lg p-10 text-center space-y-2">
              <Heart className="w-8 h-8 text-[#52647A] mx-auto" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#10243E]">
                Your wishlist is empty
              </h2>
              <p className="text-sm text-[#52647A]">
                Save courses or books while browsing to revisit them later.
              </p>
            </div>
          ) : (
            wishlistIds.map((id) => {
              const prod = products.find((p) => p.id === id);
              if (!prod) return null;
              return (
                <div
                  key={prod.id}
                  className="bg-white border border-[#E4DCCD] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-[#0F6B6E] font-medium">
                      {prod.category} · {getProductFormatLabel(prod)}
                    </p>
                    <h3 className="font-display text-base font-semibold text-[#10243E] mt-0.5 leading-snug">
                      {formatCleanTitle(prod.title)}
                    </h3>
                    <p className="font-mono-tabular text-sm font-bold text-[#10243E] mt-1">
                      ₹{prod.priceInr.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddToCart(prod)}
                      className="px-3.5 py-2 min-h-[40px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs font-semibold rounded-md transition-colors"
                    >
                      Add to cart
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveWishlist(prod.id)}
                      className="px-3.5 py-2 min-h-[40px] border border-[#C9BFA9] text-[#52647A] hover:text-[#10243E] text-xs font-semibold rounded-md transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: Profile & Saved Addresses */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-5">
            <div className="flex items-center gap-2.5 border-b border-[#E4DCCD] pb-4">
              <User className="w-5 h-5 text-[#0F6B6E]" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-[#10243E]">
                Account profile
              </h2>
            </div>

            {profileSavedToast && (
              <div
                role="status"
                className="p-3 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-xs sm:text-sm text-[#166534]"
              >
                Profile changes saved.
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const cleanName = profileName.trim() || user.name;
                const cleanPhone = profilePhone.trim();
                if (auth.currentUser) {
                  try {
                    await updateProfile(auth.currentUser, { displayName: cleanName });
                  } catch {
                    // ignore
                  }
                  try {
                    await setDoc(
                      doc(db, 'users', user.uid),
                      {
                        uid: user.uid,
                        name: cleanName.slice(0, 120),
                        email: user.email.slice(0, 256),
                        phone: cleanPhone.slice(0, 40),
                        role: user.role,
                        updatedAt: new Date().toISOString(),
                      },
                      { merge: true }
                    );
                  } catch {
                    // ignore
                  }
                }
                onUpdateProfile(cleanName, cleanPhone);
                setProfileSavedToast(true);
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="prof-name"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  maxLength={120}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>

              <div>
                <label
                  htmlFor="prof-phone"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Phone number
                </label>
                <input
                  id="prof-phone"
                  type="text"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  maxLength={30}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                <div className="p-3.5 rounded-md bg-[#FAF7F2] border border-[#E4DCCD]">
                  <span className="text-[#52647A] block">Email</span>
                  <span className="font-semibold text-[#10243E] break-all mt-0.5 block">
                    {user.email}
                  </span>
                </div>
                <div className="p-3.5 rounded-md bg-[#FAF7F2] border border-[#E4DCCD]">
                  <span className="text-[#52647A] block">Account role</span>
                  <span className="font-semibold text-[#10243E] uppercase mt-0.5 block">
                    {user.role}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                <div
                  className={`flex items-center gap-2 font-semibold ${
                    user.emailVerified ? 'text-[#166534]' : 'text-[#92400E]'
                  }`}
                >
                  <MailCheck className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Email verification: {user.emailVerified ? 'Verified' : 'Pending verification'}
                  </span>
                </div>
                {!user.emailVerified && (
                  <button
                    type="button"
                    disabled={sendingVerification}
                    onClick={handleSendVerificationEmail}
                    className="text-[#0F6B6E] underline font-semibold"
                  >
                    Resend verification link
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md transition-colors"
              >
                Save profile changes
              </button>
            </form>
          </div>

          {/* Saved Delivery Addresses (used when ordering print books) */}
          <div className="lg:col-span-5 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#E4DCCD] pb-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#0F6B6E]" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-[#10243E]">
                  Delivery addresses
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddressForm((prev) => !prev)}
                className="text-xs font-semibold text-[#0F6B6E] hover:underline"
              >
                {showAddressForm ? 'Cancel' : '+ Add address'}
              </button>
            </div>

            {addresses.length === 0 && !showAddressForm && (
              <p className="text-xs text-[#52647A] leading-relaxed">
                No delivery addresses saved. Add an address here or during checkout when ordering
                print books.
              </p>
            )}

            {addresses.length > 0 && (
              <div className="space-y-2.5">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-3.5 rounded-md bg-[#FAF7F2] border border-[#E4DCCD] flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 text-[#2C3E55]">
                      <p className="font-semibold text-[#10243E]">
                        {addr.fullName} · {addr.phone}
                      </p>
                      <p>{addr.line1}</p>
                      <p>
                        {addr.city}, {addr.state} — {addr.postalCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete address for ${addr.fullName}`}
                      onClick={() => onDeleteAddress(addr.id)}
                      className="p-1.5 text-[#52647A] hover:text-[#991B1B] rounded"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showAddressForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!addrLine1.trim() || !addrCity.trim() || !addrPin.trim()) return;
                  onSaveAddress({
                    fullName: addrName.trim() || user.name,
                    phone: addrPhone.trim(),
                    line1: addrLine1.trim(),
                    line2: '',
                    city: addrCity.trim(),
                    state: addrState.trim(),
                    postalCode: addrPin.trim(),
                    isDefault: addresses.length === 0,
                  });
                  setAddrLine1('');
                  setAddrCity('');
                  setAddrState('');
                  setAddrPin('');
                  setShowAddressForm(false);
                }}
                className="space-y-3 pt-2 border-t border-[#E4DCCD]"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Recipient name"
                    value={addrName}
                    onChange={(e) => setAddrName(e.target.value)}
                    required
                    className="px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md"
                  />
                  <input
                    type="tel"
                    placeholder="Phone number"
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    required
                    className="px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Street address & house/flat number"
                  value={addrLine1}
                  onChange={(e) => setAddrLine1(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="City"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    required
                    className="px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md"
                  />
                  <input
                    type="text"
                    placeholder="State"
                    value={addrState}
                    onChange={(e) => setAddrState(e.target.value)}
                    required
                    className="px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md"
                  />
                  <input
                    type="text"
                    placeholder="PIN code"
                    value={addrPin}
                    onChange={(e) => setAddrPin(e.target.value)}
                    required
                    className="px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md font-mono-tabular"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#10243E] hover:bg-[#193558] text-white text-xs font-semibold rounded-md transition-colors"
                >
                  Save address
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
