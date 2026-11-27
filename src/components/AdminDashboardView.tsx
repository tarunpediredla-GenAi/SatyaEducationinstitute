import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Plus,
  CheckCircle2,
  AlertCircle,
  Video,
  Layers,
  Users,
  Megaphone,
  Upload,
  Cloud,
  Trash2,
  ExternalLink,
  Copy,
  RefreshCw,
} from 'lucide-react';
import {
  MIN_COURSE_PRICE_INR,
  canUserPerformAdminOperation,
  type CatalogProduct,
  type CourseLesson,
  type ProductStatus,
} from '../utils/commerceRules';
import {
  db,
  storage,
  storageRef,
  deleteObject,
  collection,
  getDocs,
  deleteDoc,
  doc,
  uploadFileToFirebaseStorage,
  type UploadedStorageAsset,
} from '../firebase';
import type { CategoryItem, PromotionalBanner } from '../data/sampleCatalog';
import type { ActiveUserSession } from './AuthModal';
import type { UserOrderSummary } from './UserDashboardView';
import { getClientAuthHeaders, getClientAuthPayload } from '../utils/apiAuth';
import { formatCleanTitle } from './CoverArtwork';

interface AdminDashboardViewProps {
  user: ActiveUserSession | null;
  products: CatalogProduct[];
  categories: CategoryItem[];
  lessons: CourseLesson[];
  banners: PromotionalBanner[];
  onRefreshCatalog: () => Promise<void>;
  onNavigateHome?: () => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  user,
  products,
  categories,
  lessons,
  banners,
  onRefreshCatalog,
  onNavigateHome,
}) => {
  const [activeTab, setActiveTab] = useState<
    | 'overview'
    | 'courses'
    | 'storage'
    | 'categories'
    | 'orders'
    | 'customers'
    | 'banners'
  >('overview');

  const [adminOrders, setAdminOrders] = useState<UserOrderSummary[]>([]);
  const [storageAssets, setStorageAssets] = useState<UploadedStorageAsset[]>([]);
  const [uploadingLessonVideo, setUploadingLessonVideo] = useState(false);
  const [lessonUploadProgress, setLessonUploadProgress] = useState<number>(0);
  const [uploadingCloudAsset, setUploadingCloudAsset] = useState(false);
  const [cloudUploadProgress, setCloudUploadProgress] = useState<number>(0);
  const [cloudFolder, setCloudFolder] = useState<
    'protected/courses' | 'public/covers' | 'public/previews'
  >('protected/courses');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Add/Edit Course Form State (minimum ₹10,000)
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('Python');
  const [prodPrice, setProdPrice] = useState(10000);
  const [prodOrigPrice, setProdOrigPrice] = useState(15000);
  const [prodLanguage, setProdLanguage] = useState('English');
  const [prodInstructor] = useState('Satya Narayana');
  const [prodDuration, setProdDuration] = useState('24 Hours');
  const [prodLevel, setProdLevel] = useState('Intermediate');
  const [prodShortDesc, setProdShortDesc] = useState('');
  const [prodDesc, setProdDesc] = useState('');

  // Add Lesson Form State
  const [lessonCourseId, setLessonCourseId] = useState(
    products.find((p) => p.type === 'course')?.id || 'course-python-mastery'
  );
  const [lessonModule, setLessonModule] = useState('Module 3: Production Systems');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDuration, setLessonDuration] = useState(25);
  const [lessonIsPreview, setLessonIsPreview] = useState(false);
  const [lessonVideoPath, setLessonVideoPath] = useState(
    'protected/courses/course-python-mastery/new-lesson.mp4'
  );
  const [lessonNotes, setLessonNotes] = useState('');

  // Add Category Form State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Banner Form State
  const [bannerTitle, setBannerTitle] = useState(banners[0]?.title || '');
  const [bannerSubtitle, setBannerSubtitle] = useState(banners[0]?.subtitle || '');
  const [bannerCoupon, setBannerCoupon] = useState(banners[0]?.couponCode || 'SATYA20');
  const [bannerDiscount, setBannerDiscount] = useState(banners[0]?.discountPercent || 20);

  const isAuthorizedAdmin =
    user !== null &&
    canUserPerformAdminOperation({
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      customClaims: { admin: user.role === 'admin' },
    });

  const fetchStorageAssets = async () => {
    try {
      const snap = await getDocs(collection(db, 'storageAssets'));
      const list: UploadedStorageAsset[] = [];
      snap.forEach((docSnap) => {
        list.push(docSnap.data() as UploadedStorageAsset);
      });
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setStorageAssets(list);
    } catch {
      // Ignore if Firestore rules or collection is empty
    }
  };

  const fetchAdminOverview = async () => {
    if (!user || !isAuthorizedAdmin) return;
    try {
      const authHeaders = await getClientAuthHeaders(user);
      const res = await fetch('/api/admin/overview', {
        headers: authHeaders,
      });
      if (res.ok) {
        const data = await res.json();
        setAdminOrders(data.orders || []);
      }
    } catch {
      // Ignore network hiccup
    }
  };

  useEffect(() => {
    fetchAdminOverview();
    fetchStorageAssets();
  }, [user?.uid, isAuthorizedAdmin]);

  if (!isAuthorizedAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-10 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-[#991B1B] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-semibold text-[#10243E]">
            403 Forbidden — Administrator access required
          </h1>
          <p className="text-sm text-[#52647A] max-w-lg mx-auto leading-relaxed">
            Administrator privileges are required to view or manage catalogue items, orders, and
            store settings. Standard student accounts cannot access admin routes.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={
                onNavigateHome
                  ? onNavigateHome
                  : () => {
                      window.location.href = '#home';
                    }
              }
              className="px-5 py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md transition-colors"
            >
              Return to storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const executeAdminAction = async (action: string, payload: unknown, successMsg: string) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const authHeaders = await getClientAuthHeaders(user);
      const authPayload = await getClientAuthPayload(user);
      const res = await fetch('/api/admin/action', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ ...authPayload, action, payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Admin operation failed.');
        return;
      }
      setStatusMessage(successMsg);
      await onRefreshCatalog();
      await fetchAdminOverview();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Admin request error.');
    }
  };

  const paidOrders = adminOrders.filter((o) => o.paymentStatus === 'paid');
  const totalSalesInr = paidOrders.reduce((acc, o) => acc + o.totalAmountInr, 0);
  const uniqueCustomers = Array.from(
    new Map(
      adminOrders.map((o) => [
        o.userId,
        {
          uid: o.userId,
          name: o.customerName,
          email: o.customerEmail,
          ordersCount: adminOrders.filter((x) => x.userId === o.userId).length,
        },
      ])
    ).values()
  );

  const renderStatusLabel = (status: ProductStatus) => {
    if (status === 'published') return <span className="text-[#166534] font-semibold">Published</span>;
    if (status === 'draft') return <span className="text-[#92400E] font-semibold">Draft</span>;
    return <span className="text-[#52647A] font-semibold">Archived</span>;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* Editorial Admin Header */}
      <div className="bg-white border border-[#E4DCCD] rounded-lg p-5 sm:p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Administration</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E] mt-1 leading-tight">
            Catalogue, Orders &amp; Media Management
          </h1>
          <p className="text-xs sm:text-sm text-[#52647A] mt-1 break-all">
            Signed in as administrator: {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onRefreshCatalog();
            fetchAdminOverview();
            fetchStorageAssets();
          }}
          className="px-4 py-2.5 min-h-[44px] sm:min-h-0 bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#C9BFA9] text-[#10243E] text-xs sm:text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 self-stretch sm:self-auto whitespace-nowrap transition-colors"
        >
          <RefreshCw className="w-4 h-4 text-[#52647A]" aria-hidden="true" />
          <span>Refresh data</span>
        </button>
      </div>

      {/* Feedback Banners */}
      {statusMessage && (
        <div
          role="status"
          className="mb-6 p-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs sm:text-sm text-[#166534] flex items-start gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Admin Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Administration sections"
        className="flex items-center gap-1 border-b border-[#E4DCCD] mb-6 sm:mb-8 overflow-x-auto no-scrollbar"
      >
        {(
          [
            { id: 'overview', label: 'Overview & Catalogue' },
            { id: 'courses', label: 'Add Course & Lessons' },
            { id: 'storage', label: `Storage (${storageAssets.length})` },
            { id: 'categories', label: `Tracks (${categories.length})` },
            { id: 'orders', label: `Orders (${adminOrders.length})` },
            { id: 'customers', label: `Customers (${uniqueCustomers.length})` },
            { id: 'banners', label: 'Featured & Offers' },
          ] as const
        ).map((tab) => {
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

      {/* TAB 1: Overview & Live Catalogue Control */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E4DCCD] rounded-lg p-5">
              <span className="text-xs text-[#52647A]">Verified revenue (paid orders)</span>
              <p className="font-mono-tabular text-2xl font-bold text-[#10243E] mt-1">
                ₹{totalSalesInr.toLocaleString('en-IN')}
              </p>
              <span className="text-[11px] text-[#52647A] mt-1 block">
                Calculated from confirmed orders
              </span>
            </div>

            <div className="bg-white border border-[#E4DCCD] rounded-lg p-5">
              <span className="text-xs text-[#52647A]">Paid / total orders</span>
              <p className="font-mono-tabular text-2xl font-bold text-[#10243E] mt-1">
                {paidOrders.length} / {adminOrders.length}
              </p>
              <span className="text-[11px] text-[#52647A] mt-1 block">
                Recorded store orders
              </span>
            </div>

            <div className="bg-white border border-[#E4DCCD] rounded-lg p-5">
              <span className="text-xs text-[#52647A]">Catalogue items</span>
              <p className="font-mono-tabular text-2xl font-bold text-[#10243E] mt-1">
                {products.length}
              </p>
              <span className="text-[11px] text-[#52647A] mt-1 block">
                {products.filter((p) => p.status === 'published').length} published ·{' '}
                {lessons.length} lessons
              </span>
            </div>

            <div className="bg-white border border-[#E4DCCD] rounded-lg p-5">
              <span className="text-xs text-[#52647A]">Customers with orders</span>
              <p className="font-mono-tabular text-2xl font-bold text-[#10243E] mt-1">
                {uniqueCustomers.length}
              </p>
              <span className="text-[11px] text-[#52647A] mt-1 block">
                Credentials isolated
              </span>
            </div>
          </div>

          {/* Live Catalogue & Pricing Control — responsive mobile cards + desktop table */}
          <div className="bg-white border border-[#E4DCCD] rounded-lg overflow-hidden">
            <div className="p-5 border-b border-[#E4DCCD] bg-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#10243E]">
                  Catalogue inventory &amp; pricing
                </h2>
                <p className="text-xs text-[#52647A] mt-0.5">
                  Publish, unpublish, archive, or update course fee tiers (₹10,000 / ₹20,000 /
                  ₹50,000).
                </p>
              </div>
            </div>

            {/* Mobile Card List (under md) */}
            <div className="md:hidden divide-y divide-[#E4DCCD]">
              {products.map((prod) => (
                <div key={prod.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-[#10243E] leading-snug break-words">
                        {formatCleanTitle(prod.title)}
                      </p>
                      <p className="text-xs text-[#52647A]">
                        {prod.category} · {prod.duration} · {renderStatusLabel(prod.status)}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-sm font-bold text-[#10243E] shrink-0">
                      ₹{prod.priceInr.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['published', 'draft', 'archived'] as ProductStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={prod.status === st}
                        onClick={() =>
                          executeAdminAction(
                            'update_product_status',
                            { productId: prod.id, status: st },
                            `Updated "${formatCleanTitle(prod.title)}" status to ${st}.`
                          )
                        }
                        className={`px-2.5 py-1.5 min-h-[36px] rounded text-xs font-semibold capitalize ${
                          prod.status === st
                            ? 'bg-[#10243E] text-white'
                            : 'bg-[#FAF7F2] border border-[#C9BFA9] text-[#10243E]'
                        }`}
                      >
                        {st === 'draft' ? 'Unpublish' : st}
                      </button>
                    ))}
                    {([10000, 20000, 50000] as const).map((tierPrice) => (
                      <button
                        key={tierPrice}
                        type="button"
                        disabled={prod.priceInr === tierPrice}
                        onClick={() =>
                          executeAdminAction(
                            'update_product_status',
                            { productId: prod.id, priceInr: tierPrice },
                            `Updated "${formatCleanTitle(prod.title)}" price to ₹${tierPrice.toLocaleString('en-IN')}.`
                          )
                        }
                        className={`px-2.5 py-1.5 min-h-[36px] rounded text-xs font-mono-tabular font-semibold whitespace-nowrap ${
                          prod.priceInr === tierPrice
                            ? 'bg-[#0F6B6E] text-white'
                            : 'bg-[#E6F3F3] text-[#0B4F52] hover:bg-[#D0E8E9]'
                        }`}
                      >
                        ₹{tierPrice / 1000}k
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF7F2] border-b border-[#E4DCCD] text-[#52647A]">
                    <th className="py-3 px-4 font-semibold">Title</th>
                    <th className="py-3 px-4 font-semibold">Track &amp; Duration</th>
                    <th className="py-3 px-4 font-semibold">Price (INR)</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4DCCD]">
                  {products.map((prod) => (
                    <tr key={prod.id} className="hover:bg-[#FAF7F2]/70 align-top">
                      <td className="py-3.5 px-4 font-semibold text-[#10243E] max-w-sm leading-snug">
                        {formatCleanTitle(prod.title)}
                      </td>
                      <td className="py-3.5 px-4 text-[#52647A] whitespace-nowrap">
                        {prod.category} · {prod.duration}
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular font-semibold text-[#10243E] whitespace-nowrap">
                        ₹{prod.priceInr.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {renderStatusLabel(prod.status)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(['published', 'draft', 'archived'] as ProductStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={prod.status === st}
                              onClick={() =>
                                executeAdminAction(
                                  'update_product_status',
                                  { productId: prod.id, status: st },
                                  `Updated "${formatCleanTitle(prod.title)}" status to ${st}.`
                                )
                              }
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize transition-colors ${
                                prod.status === st
                                  ? 'bg-[#10243E] text-white'
                                  : 'bg-[#FAF7F2] border border-[#C9BFA9] text-[#10243E] hover:bg-[#F3EDE2]'
                              }`}
                            >
                              {st === 'draft' ? 'Unpublish' : st}
                            </button>
                          ))}
                          {([10000, 20000, 50000] as const).map((tierPrice) => (
                            <button
                              key={tierPrice}
                              type="button"
                              disabled={prod.priceInr === tierPrice}
                              onClick={() =>
                                executeAdminAction(
                                  'update_product_status',
                                  { productId: prod.id, priceInr: tierPrice },
                                  `Updated "${formatCleanTitle(prod.title)}" price to ₹${tierPrice.toLocaleString('en-IN')}.`
                                )
                              }
                              className={`px-2.5 py-1 rounded text-[11px] font-mono-tabular font-semibold whitespace-nowrap transition-colors ${
                                prod.priceInr === tierPrice
                                  ? 'bg-[#0F6B6E] text-white'
                                  : 'bg-[#E6F3F3] text-[#0B4F52] hover:bg-[#D0E8E9]'
                              }`}
                            >
                              ₹{tierPrice / 1000}k
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Add / Edit Courses & Upload Lesson Recordings */}
      {activeTab === 'courses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Create Course Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!prodTitle.trim()) return;
              const slug = prodTitle
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/(^-|-$)/g, '');
              const newCourse: CatalogProduct = {
                id: `course-${slug}-${Date.now().toString().slice(-4)}`,
                title: prodTitle.trim(),
                slug,
                type: 'course',
                category: prodCategory,
                priceInr: Math.max(MIN_COURSE_PRICE_INR, Number(prodPrice) || 10000),
                originalPriceInr: Math.max(
                  Math.max(MIN_COURSE_PRICE_INR, Number(prodPrice) || 10000),
                  Number(prodOrigPrice) || 15000
                ),
                language: prodLanguage.trim() || 'English',
                format: 'recorded_course',
                stock: 9999,
                featured: true,
                status: 'published',
                authorOrInstructor: prodInstructor.trim() || 'Satya Narayana',
                shortDescription:
                  prodShortDesc.trim() ||
                  'Recorded technology course with modular video lessons and code notes.',
                description:
                  prodDesc.trim() ||
                  'Comprehensive curriculum with practical exercises and recorded video modules.',
                coverType: 'HD Recorded Course',
                level: prodLevel.trim() || 'Intermediate',
                duration: prodDuration.trim() || '24 Hours',
                previewVideoUrl:
                  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
              };
              executeAdminAction(
                'upsert_product',
                newCourse,
                `Course "${newCourse.title}" published to catalogue.`
              );
              setProdTitle('');
              setProdShortDesc('');
              setProdDesc('');
            }}
            className="lg:col-span-6 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#E4DCCD] pb-3.5">
              <Video className="w-5 h-5 text-[#0F6B6E]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#10243E]">
                Add new recorded course
              </h2>
            </div>

            <div>
              <label
                htmlFor="admin-course-title"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Course title
              </label>
              <input
                id="admin-course-title"
                type="text"
                value={prodTitle}
                onChange={(e) => setProdTitle(e.target.value)}
                placeholder="e.g. Mastering SQL & PostgreSQL Indexing"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="admin-course-cat"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Subject track
                </label>
                <select
                  id="admin-course-cat"
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="admin-course-price"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Price (INR · Min ₹10,000)
                </label>
                <input
                  id="admin-course-price"
                  type="number"
                  min={MIN_COURSE_PRICE_INR}
                  step={1000}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md font-mono-tabular text-[#10243E]"
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {([10000, 20000, 50000] as const).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => {
                        setProdPrice(tier);
                        setProdOrigPrice(Math.round(tier * 1.3));
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-mono-tabular font-semibold ${
                        prodPrice === tier
                          ? 'bg-[#0F6B6E] text-white'
                          : 'bg-[#FAF7F2] border border-[#C9BFA9] text-[#10243E]'
                      }`}
                    >
                      ₹{tier.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="admin-course-lang"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Language
                </label>
                <input
                  id="admin-course-lang"
                  type="text"
                  value={prodLanguage}
                  onChange={(e) => setProdLanguage(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-course-level"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Level
                </label>
                <input
                  id="admin-course-level"
                  type="text"
                  value={prodLevel}
                  onChange={(e) => setProdLevel(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-course-dur"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Total duration
                </label>
                <input
                  id="admin-course-dur"
                  type="text"
                  value={prodDuration}
                  onChange={(e) => setProdDuration(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-course-short"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Short summary
              </label>
              <input
                id="admin-course-short"
                type="text"
                value={prodShortDesc}
                onChange={(e) => setProdShortDesc(e.target.value)}
                placeholder="Concise one-line summary for catalogue cards"
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-course-desc"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Detailed syllabus &amp; overview
              </label>
              <textarea
                id="admin-course-desc"
                rows={3}
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                placeholder="Describe modules, practical exercises, and course scope..."
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Publish course</span>
            </button>
          </form>

          {/* Add Module Lesson Recording Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!lessonTitle.trim()) return;
              const existingCount = lessons.filter((l) => l.courseId === lessonCourseId).length;
              const newLesson: CourseLesson = {
                id: `lesson-${Date.now()}`,
                courseId: lessonCourseId,
                moduleTitle: lessonModule.trim() || 'Module 1',
                title: lessonTitle.trim(),
                orderIndex: existingCount + 1,
                durationMinutes: Number(lessonDuration) || 20,
                isFreePreview: lessonIsPreview,
                videoStoragePath: lessonVideoPath.trim(),
                notes:
                  lessonNotes.trim() ||
                  'Recorded lecture with annotated examples and lesson notes.',
              };
              executeAdminAction(
                'add_lesson',
                newLesson,
                `Added lesson "${newLesson.title}" to course.`
              );
              setLessonTitle('');
              setLessonNotes('');
            }}
            className="lg:col-span-6 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#E4DCCD] pb-3.5">
              <Layers className="w-5 h-5 text-[#0F6B6E]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#10243E]">
                Add module lesson recording
              </h2>
            </div>

            <div>
              <label
                htmlFor="admin-lesson-course"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Target course
              </label>
              <select
                id="admin-lesson-course"
                value={lessonCourseId}
                onChange={(e) => setLessonCourseId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              >
                {products
                  .filter((p) => p.type === 'course')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatCleanTitle(c.title)}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="admin-lesson-mod"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Module name
                </label>
                <input
                  id="admin-lesson-mod"
                  type="text"
                  value={lessonModule}
                  onChange={(e) => setLessonModule(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-lesson-dur"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Duration (minutes)
                </label>
                <input
                  id="admin-lesson-dur"
                  type="number"
                  value={lessonDuration}
                  onChange={(e) => setLessonDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md font-mono-tabular text-[#10243E]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-lesson-title"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Lesson title
              </label>
              <input
                id="admin-lesson-title"
                type="text"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="e.g. 04. Async Database Pools & Query Optimization"
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="admin-lesson-path"
                className="block text-xs font-semibold text-[#10243E]"
              >
                Video URL or Firebase Storage path (MP4/WebM)
              </label>
              <input
                id="admin-lesson-path"
                type="text"
                value={lessonVideoPath}
                onChange={(e) => setLessonVideoPath(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md font-mono-tabular text-[#10243E]"
              />
              <div className="p-3.5 rounded-md bg-[#FAF7F2] border border-[#E4DCCD] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#10243E] flex items-center gap-1.5">
                    <Cloud className="w-3.5 h-3.5 text-[#0F6B6E]" aria-hidden="true" />
                    <span>Upload video to Firebase Storage</span>
                  </span>
                  {uploadingLessonVideo && (
                    <span className="text-xs font-mono-tabular font-bold text-[#0F6B6E]">
                      {lessonUploadProgress}%
                    </span>
                  )}
                </div>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/*"
                  disabled={uploadingLessonVideo}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file || !user) return;
                    setUploadingLessonVideo(true);
                    setLessonUploadProgress(0);
                    setErrorMessage(null);
                    try {
                      const uploaded = await uploadFileToFirebaseStorage({
                        file,
                        folder: lessonIsPreview ? 'public/previews' : 'protected/courses',
                        subPath: lessonCourseId,
                        uploadedByUid: user.uid,
                        isAdmin: true,
                        onProgress: (pct) => setLessonUploadProgress(pct),
                      });
                      setLessonVideoPath(
                        lessonIsPreview ? uploaded.downloadUrl : uploaded.storagePath
                      );
                      setStorageAssets((prev) => [uploaded, ...prev]);
                      setStatusMessage(
                        `Uploaded "${file.name}" to Firebase Storage (${uploaded.storagePath}).`
                      );
                    } catch (err) {
                      setErrorMessage(
                        err instanceof Error
                          ? `Firebase Storage upload error: ${err.message}`
                          : 'Firebase Storage upload failed.'
                      );
                    } finally {
                      setUploadingLessonVideo(false);
                    }
                  }}
                  className="block w-full text-xs text-[#52647A] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#10243E] file:text-white hover:file:bg-[#193558]"
                />
                {uploadingLessonVideo && (
                  <div className="w-full h-1.5 bg-[#E4DCCD] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0F6B6E] transition-all"
                      style={{ width: `${lessonUploadProgress}%` }}
                    />
                  </div>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#2C3E55] cursor-pointer">
              <input
                type="checkbox"
                checked={lessonIsPreview}
                onChange={(e) => setLessonIsPreview(e.target.checked)}
              />
              <span>Mark as public free preview lesson</span>
            </label>

            <button
              type="submit"
              disabled={uploadingLessonVideo}
              className="w-full py-2.5 min-h-[44px] bg-[#10243E] hover:bg-[#193558] text-white text-sm font-semibold rounded-md disabled:opacity-50 transition-colors"
            >
              Add lesson to syllabus
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Firebase Storage Cloud Media Manager */}
      {activeTab === 'storage' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E4DCCD] pb-3.5">
              <Cloud className="w-5 h-5 text-[#0F6B6E]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#10243E]">
                Upload media to Firebase Storage
              </h2>
            </div>
            <p className="text-xs text-[#52647A] leading-relaxed">
              Upload course lesson videos (MP4/WebM), public preview clips, or cover artwork to the
              configured Firebase Storage bucket.
            </p>

            <div>
              <label
                htmlFor="storage-folder-select"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Target folder
              </label>
              <select
                id="storage-folder-select"
                value={cloudFolder}
                onChange={(e) =>
                  setCloudFolder(
                    e.target.value as 'protected/courses' | 'public/covers' | 'public/previews'
                  )
                }
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              >
                <option value="protected/courses">protected/courses (Course Videos)</option>
                <option value="public/previews">public/previews (Public Preview Videos)</option>
                <option value="public/covers">public/covers (Cover Artwork)</option>
              </select>
            </div>

            <div className="p-4 border border-dashed border-[#C9BFA9] rounded-lg bg-[#FAF7F2] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#10243E] flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-[#0F6B6E]" aria-hidden="true" />
                  <span>Select file to upload</span>
                </span>
                {uploadingCloudAsset && (
                  <span className="text-xs font-mono-tabular font-bold text-[#0F6B6E]">
                    {cloudUploadProgress}%
                  </span>
                )}
              </div>
              <input
                type="file"
                disabled={uploadingCloudAsset}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file || !user) return;
                  setUploadingCloudAsset(true);
                  setCloudUploadProgress(0);
                  setErrorMessage(null);
                  setStatusMessage(null);
                  try {
                    const uploaded = await uploadFileToFirebaseStorage({
                      file,
                      folder: cloudFolder,
                      uploadedByUid: user.uid,
                      isAdmin: true,
                      onProgress: (pct) => setCloudUploadProgress(pct),
                    });
                    setStorageAssets((prev) => [uploaded, ...prev]);
                    setStatusMessage(
                      `Uploaded "${file.name}" to Firebase Storage at ${uploaded.storagePath}.`
                    );
                  } catch (err) {
                    setErrorMessage(
                      err instanceof Error
                        ? `Firebase Storage upload failed: ${err.message}`
                        : 'Firebase Storage upload failed.'
                    );
                  } finally {
                    setUploadingCloudAsset(false);
                  }
                }}
                className="block w-full text-xs text-[#52647A] file:mr-3 file:py-2 file:px-3.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0F6B6E] file:text-white hover:file:bg-[#0B5558]"
              />
              {uploadingCloudAsset && (
                <div className="w-full h-2 bg-[#E4DCCD] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0F6B6E] transition-all"
                    style={{ width: `${cloudUploadProgress}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DCCD] pb-3.5">
              <h3 className="font-display text-lg font-semibold text-[#10243E]">
                Uploaded storage files ({storageAssets.length})
              </h3>
              <button
                type="button"
                onClick={fetchStorageAssets}
                className="px-3 py-1.5 bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#C9BFA9] text-[#10243E] text-xs font-semibold rounded-md transition-colors"
              >
                Refresh list
              </button>
            </div>

            {storageAssets.length === 0 ? (
              <p className="text-xs text-[#52647A] py-8 text-center">
                No files uploaded to Firebase Storage yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E4DCCD] border border-[#E4DCCD] rounded-md">
                {storageAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="font-semibold text-[#10243E] break-all">{asset.fileName}</p>
                      <p className="font-mono-tabular text-[11px] text-[#52647A] break-all">
                        {asset.storagePath} · {(asset.sizeBytes / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(asset.downloadUrl);
                          setStatusMessage(`Copied Firebase Storage URL for "${asset.fileName}".`);
                        }}
                        className="px-2.5 py-1.5 bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#C9BFA9] text-[#10243E] font-semibold rounded inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy URL</span>
                      </button>
                      <a
                        href={asset.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 bg-[#E6F3F3] hover:bg-[#D0E8E9] text-[#0B4F52] font-semibold rounded inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open</span>
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteObject(storageRef(storage, asset.storagePath));
                          } catch {
                            // Ignore if already removed in bucket
                          }
                          try {
                            await deleteDoc(doc(db, 'storageAssets', asset.id));
                          } catch {
                            // Ignore
                          }
                          setStorageAssets((prev) => prev.filter((x) => x.id !== asset.id));
                          setStatusMessage(`Removed "${asset.fileName}" from Firebase Storage.`);
                        }}
                        className="p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] rounded"
                        aria-label={`Delete ${asset.fileName}`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Subject Tracks Manager */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E4DCCD] rounded-lg p-6">
            <h2 className="font-display text-lg font-semibold text-[#10243E] mb-4">
              Subject tracks
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-3.5 rounded-md border border-[#E4DCCD] bg-[#FAF7F2]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#10243E]">{cat.name}</span>
                    <span className="text-[11px] font-mono-tabular text-[#0F6B6E] uppercase">
                      {cat.group}
                    </span>
                  </div>
                  <p className="text-xs text-[#52647A] mt-1 leading-relaxed">{cat.description}</p>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!catName.trim()) return;
              const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              executeAdminAction(
                'add_category',
                {
                  id: `cat-${slug}`,
                  name: catName.trim(),
                  slug,
                  description:
                    catDesc.trim() || `Online courses covering ${catName.trim()}.`,
                  group: 'technology',
                  active: true,
                },
                `Category "${catName.trim()}" added.`
              );
              setCatName('');
              setCatDesc('');
            }}
            className="lg:col-span-5 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-semibold text-[#10243E]">
              Add new subject track
            </h3>
            <div>
              <label
                htmlFor="admin-cat-name"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Track name
              </label>
              <input
                id="admin-cat-name"
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Kubernetes, System Design, Machine Learning"
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>
            <div>
              <label
                htmlFor="admin-cat-desc"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Description
              </label>
              <input
                id="admin-cat-desc"
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md transition-colors"
            >
              Add track
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: Orders, Payments & Refunds */}
      {activeTab === 'orders' && (
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E4DCCD] pb-3.5">
            <ShieldCheck className="w-5 h-5 text-[#0F6B6E]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#10243E]">
              Orders &amp; payment status
            </h2>
          </div>

          {adminOrders.length === 0 ? (
            <p className="text-sm text-[#52647A] py-8 text-center">
              No student orders recorded yet. Verified orders will appear here.
            </p>
          ) : (
            <div className="space-y-4">
              {adminOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-lg border border-[#E4DCCD] space-y-3 bg-[#FAF7F2]/60"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono-tabular text-xs font-bold text-[#10243E] break-all">
                        {ord.id}
                      </span>
                      <span className="text-xs text-[#C9BFA9] mx-2" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs text-[#2C3E55] break-all">
                        {ord.customerName} ({ord.customerEmail})
                      </span>
                    </div>
                    <span className="font-mono-tabular text-sm font-bold text-[#10243E] shrink-0">
                      ₹{ord.totalAmountInr.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#10243E] font-medium leading-snug">
                    {ord.itemSummary}
                  </p>
                  <p className="text-xs text-[#52647A]">Fulfilment: {ord.shippingAddressSummary}</p>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 pt-3 border-t border-[#E4DCCD] text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#10243E] mr-1">Shipment:</span>
                      {(['processing', 'packed', 'shipped', 'delivered'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            executeAdminAction(
                              'update_order',
                              { orderId: ord.id, shipmentStatus: st },
                              `Order ${ord.id} shipment status updated to ${st}.`
                            )
                          }
                          className={`px-2.5 py-1.5 rounded capitalize font-semibold transition-colors ${
                            ord.shipmentStatus === st
                              ? 'bg-[#10243E] text-white'
                              : 'bg-white border border-[#C9BFA9] text-[#2C3E55] hover:bg-[#FAF7F2]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#10243E]">
                        Payment: <span className="uppercase">{ord.paymentStatus}</span>
                      </span>
                      {ord.paymentStatus === 'paid' && (
                        <button
                          type="button"
                          onClick={() =>
                            executeAdminAction(
                              'update_order',
                              { orderId: ord.id, paymentStatus: 'refunded' },
                              `Order ${ord.id} marked as refunded.`
                            )
                          }
                          className="px-3 py-1.5 rounded bg-[#FEF9EC] border border-[#E5C98B] text-[#78350F] hover:bg-[#FDEFC9] font-semibold transition-colors"
                        >
                          Issue refund
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: Customers Directory */}
      {activeTab === 'customers' && (
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E4DCCD] pb-3.5">
            <Users className="w-5 h-5 text-[#0F6B6E]" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#10243E]">
              Customer directory
            </h2>
          </div>
          <p className="text-xs text-[#52647A]">
            Displays customer profile summaries and order counts. Credentials and payment details
            are never exposed.
          </p>
          {uniqueCustomers.length === 0 ? (
            <p className="text-sm text-[#52647A] py-6 text-center">No customer orders yet.</p>
          ) : (
            <div className="divide-y divide-[#E4DCCD] border border-[#E4DCCD] rounded-md">
              {uniqueCustomers.map((c) => (
                <div
                  key={c.uid}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#10243E]">{c.name}</p>
                    <p className="text-[#52647A] break-all">
                      {c.email} · UID: <span className="font-mono-tabular">{c.uid}</span>
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold text-[#10243E] shrink-0">
                    {c.ordersCount} {c.ordersCount === 1 ? 'order' : 'orders'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: Featured Products & Offer Settings */}
      {activeTab === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              executeAdminAction(
                'upsert_banner',
                {
                  id: 'banner-launch-offer',
                  title: bannerTitle.trim(),
                  subtitle: bannerSubtitle.trim(),
                  ctaText: 'Explore courses',
                  ctaLink: 'courses',
                  couponCode: bannerCoupon.trim().toUpperCase(),
                  discountPercent: Number(bannerDiscount) || 20,
                  active: true,
                },
                'Storefront offer settings updated.'
              );
            }}
            className="lg:col-span-6 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-[#E4DCCD] pb-3.5">
              <Megaphone className="w-5 h-5 text-[#0F6B6E]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#10243E]">
                Offer &amp; coupon configuration
              </h2>
            </div>

            <div>
              <label
                htmlFor="banner-title"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Headline
              </label>
              <input
                id="banner-title"
                type="text"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>

            <div>
              <label
                htmlFor="banner-sub"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Subtitle
              </label>
              <input
                id="banner-sub"
                type="text"
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="banner-coupon"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Coupon code
                </label>
                <input
                  id="banner-coupon"
                  type="text"
                  value={bannerCoupon}
                  onChange={(e) => setBannerCoupon(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md font-mono-tabular uppercase text-[#10243E]"
                />
              </div>
              <div>
                <label
                  htmlFor="banner-pct"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Discount (%)
                </label>
                <input
                  id="banner-pct"
                  type="number"
                  value={bannerDiscount}
                  onChange={(e) => setBannerDiscount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md font-mono-tabular text-[#10243E]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md transition-colors"
            >
              Save configuration
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-3">
            <h3 className="font-display text-lg font-semibold text-[#10243E] border-b border-[#E4DCCD] pb-3.5">
              Homepage featured items
            </h3>
            <div className="divide-y divide-[#E4DCCD]">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-[#10243E] leading-snug">
                    {formatCleanTitle(p.title)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      executeAdminAction(
                        'update_product_status',
                        { productId: p.id, featured: !p.featured },
                        `Updated featured state for "${formatCleanTitle(p.title)}".`
                      )
                    }
                    className={`px-3 py-1.5 rounded font-semibold shrink-0 self-start sm:self-auto transition-colors ${
                      p.featured
                        ? 'bg-[#0F6B6E] text-white'
                        : 'bg-[#FAF7F2] border border-[#C9BFA9] text-[#52647A]'
                    }`}
                  >
                    {p.featured ? 'Featured' : 'Not featured'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
