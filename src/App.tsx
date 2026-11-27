/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Menu,
  X,
  Heart,
  ArrowRight,
  LogIn,
  LogOut,
  BookOpen,
  Play,
  SlidersHorizontal,
  CheckCircle2,
} from 'lucide-react';
import {
  BUSINESS_COMPLIANCE_INFO,
  type CatalogProduct,
  type CourseLesson,
  type CoursePriceTierFilter,
} from './utils/commerceRules';
import {
  filterAndSortCatalog,
  getCollectionLabel,
  getProductFormatLabel,
  getResumeLessonForCourse,
  type CatalogCollectionFilter,
  type CatalogLevelFilter,
  type CatalogSortOption,
} from './utils/catalogHelpers';
import { auth, onAuthStateChanged, signOut } from './firebase';
import { getClientAuthHeaders } from './utils/apiAuth';
import {
  INITIAL_BANNERS,
  INITIAL_CATEGORIES,
  INITIAL_COURSE_DETAILS,
  INITIAL_LESSONS,
  INITIAL_PRODUCTS,
  type CategoryItem,
  type CourseCurriculumDetails,
  type PromotionalBanner,
} from './data/sampleCatalog';
import { CoverArtwork, formatCleanTitle } from './components/CoverArtwork';
import {
  AuthModal,
  buildAndSyncFirebaseUserSession,
  type ActiveUserSession,
} from './components/AuthModal';
import { ProductDetailView } from './components/ProductDetailView';
import {
  CartCheckoutView,
  type CartItemState,
  type SavedAddressRecord,
} from './components/CartCheckoutView';
import {
  UserDashboardView,
  type DashboardTabId,
  type LessonProgressRecord,
  type UserEntitlementSummary,
  type UserOrderSummary,
} from './components/UserDashboardView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { StaticAndGuideViews, type StaticPageType } from './components/StaticAndGuideViews';

type ActiveView =
  | 'home'
  | 'courses'
  | 'catalog'
  | 'product-detail'
  | 'cart'
  | 'dashboard'
  | 'admin'
  | StaticPageType;

const PROGRESS_STORAGE_PREFIX = 'satya_lesson_progress_';

function loadSavedProgress(uid: string): Record<string, LessonProgressRecord> {
  try {
    const raw = window.localStorage.getItem(`${PROGRESS_STORAGE_PREFIX}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, LessonProgressRecord>;
    }
  } catch {
    // Ignore storage unavailability
  }
  return {};
}

function persistSavedProgress(
  uid: string,
  progress: Record<string, LessonProgressRecord>
): void {
  try {
    window.localStorage.setItem(`${PROGRESS_STORAGE_PREFIX}${uid}`, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [selectedProductId, setSelectedProductId] = useState<string>(INITIAL_PRODUCTS[0].id);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'reset'>('login');

  // Catalogue state synchronized with backend /api/catalog
  const [products, setProducts] = useState<CatalogProduct[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<CategoryItem[]>(INITIAL_CATEGORIES);
  const [courseDetailsMap, setCourseDetailsMap] =
    useState<Record<string, CourseCurriculumDetails>>(INITIAL_COURSE_DETAILS);
  const [lessons, setLessons] = useState<CourseLesson[]>(INITIAL_LESSONS);
  const [banners, setBanners] = useState<PromotionalBanner[]>(INITIAL_BANNERS);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  // Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [collectionFilter, setCollectionFilter] = useState<CatalogCollectionFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [priceFilter, setPriceFilter] = useState<CoursePriceTierFilter>('all');
  const [levelFilter, setLevelFilter] = useState<CatalogLevelFilter>('all');
  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured');

  // User Session & Isolated Personal State (managed via Firebase Authentication)
  const [user, setUser] = useState<ActiveUserSession | null>(null);
  const [cart, setCart] = useState<CartItemState[]>([
    { productId: 'course-python-mastery', quantity: 1 },
  ]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddressRecord[]>([]);

  const [orders, setOrders] = useState<UserOrderSummary[]>([]);
  const [entitlements, setEntitlements] = useState<UserEntitlementSummary[]>([]);
  const [progressByLessonId, setProgressByLessonId] = useState<
    Record<string, LessonProgressRecord>
  >({});

  const [dashboardInitialTab, setDashboardInitialTab] = useState<DashboardTabId>('courses');
  const [dashboardInitialCourseId, setDashboardInitialCourseId] = useState<string | null>(null);
  const [dashboardInitialLessonId, setDashboardInitialLessonId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const navigateTo = (view: ActiveView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setUser(null);
    setOrders([]);
    setEntitlements([]);
    setProgressByLessonId({});
    showToast('Signed out.');
    if (activeView === 'dashboard' || activeView === 'admin') {
      setActiveView('home');
    }
  };

  const fetchCatalogFromServer = async () => {
    setLoadingCatalog(true);
    try {
      const res = await fetch('/api/catalog');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
        }
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        }
        if (data.courseDetails) {
          setCourseDetailsMap(data.courseDetails);
        }
        if (Array.isArray(data.lessons) && data.lessons.length > 0) {
          setLessons(data.lessons);
        }
        if (Array.isArray(data.banners) && data.banners.length > 0) {
          setBanners(data.banners);
        }
      }
    } catch {
      // Fallback to embedded catalog
    } finally {
      setLoadingCatalog(false);
    }
  };

  const fetchUserLibraryFromServer = async (activeSession: ActiveUserSession | null) => {
    if (!activeSession) {
      setOrders([]);
      setEntitlements([]);
      return;
    }
    try {
      const authHeaders = await getClientAuthHeaders(activeSession);
      const res = await fetch('/api/user/library', {
        headers: authHeaders,
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
        setEntitlements(data.entitlements || []);
      }
    } catch {
      // Ignore transient error
    }
  };

  useEffect(() => {
    fetchCatalogFromServer();

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const synced = await buildAndSyncFirebaseUserSession(fbUser);
        setUser(synced);
      } else {
        setUser(null);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    fetchUserLibraryFromServer(user);
    if (user?.uid) {
      setProgressByLessonId(loadSavedProgress(user.uid));
    } else {
      setProgressByLessonId({});
    }
  }, [user?.uid]);

  // All published items (courses, engineering books, and children's storybooks)
  const publishedProducts = useMemo(
    () => products.filter((p) => p.status === 'published'),
    [products]
  );

  const recordedCourses = useMemo(
    () => publishedProducts.filter((p) => p.type === 'course'),
    [publishedProducts]
  );

  const engineeringBooks = useMemo(
    () => publishedProducts.filter((p) => p.type === 'book'),
    [publishedProducts]
  );

  const storybooks = useMemo(
    () => publishedProducts.filter((p) => p.type === 'storybook'),
    [publishedProducts]
  );

  const heroShowcaseProducts = useMemo(() => {
    const featured = publishedProducts.filter((p) => p.featured);
    return (featured.length >= 3 ? featured : publishedProducts).slice(0, 3);
  }, [publishedProducts]);

  const effectiveCollection: CatalogCollectionFilter =
    activeView === 'courses' ? 'courses' : collectionFilter;

  const filteredProducts = useMemo(
    () =>
      filterAndSortCatalog(publishedProducts, {
        collection: effectiveCollection,
        category: selectedCategory,
        priceTier: priceFilter,
        level: levelFilter,
        searchQuery,
        sortBy,
      }),
    [
      publishedProducts,
      effectiveCollection,
      selectedCategory,
      priceFilter,
      levelFilter,
      searchQuery,
      sortBy,
    ]
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedCategory !== 'All' ||
    priceFilter !== 'all' ||
    levelFilter !== 'all' ||
    (activeView === 'catalog' && collectionFilter !== 'all');

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setPriceFilter('all');
    setLevelFilter('all');
    setCollectionFilter('all');
    setSortBy('featured');
  };

  const handleAddToCart = (product: CatalogProduct) => {
    const clean = formatCleanTitle(product.title);
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (product.format === 'recorded_course') {
          showToast(`"${clean}" is already in your cart.`);
          return prev;
        }
        showToast(`Updated quantity for "${clean}" in cart.`);
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + 1) }
            : item
        );
      }
      showToast(`Added "${clean}" to cart.`);
      return [...prev, { productId: product.id, quantity: 1 }];
    });
  };

  const handleBuyNow = (product: CatalogProduct) => {
    handleAddToCart(product);
    navigateTo('cart');
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      if (prev.includes(productId)) {
        showToast('Removed from wishlist.');
        return prev.filter((id) => id !== productId);
      }
      showToast('Saved to wishlist.');
      return [...prev, productId];
    });
  };

  const handleOpenProductDetail = (productId: string) => {
    setSelectedProductId(productId);
    navigateTo('product-detail');
  };

  const handleOpenMyLearning = (
    courseId?: string,
    lessonId?: string,
    tab: DashboardTabId = 'courses'
  ) => {
    setDashboardInitialTab(tab);
    setDashboardInitialCourseId(courseId ?? null);
    setDashboardInitialLessonId(lessonId ?? null);
    if (!user) {
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    navigateTo('dashboard');
  };

  const handleToggleLessonCompleted = (
    courseId: string,
    lessonId: string,
    watchedSeconds: number
  ) => {
    setProgressByLessonId((prev) => {
      const current = prev[lessonId];
      const next: Record<string, LessonProgressRecord> = {
        ...prev,
        [lessonId]: {
          lessonId,
          courseId,
          completed: !current?.completed,
          watchedSeconds: Math.max(watchedSeconds, current?.watchedSeconds || 0),
        },
      };
      if (user?.uid) {
        persistSavedProgress(user.uid, next);
      }
      return next;
    });
  };

  const handleUpdateLessonProgress = (
    courseId: string,
    lessonId: string,
    watchedSeconds: number,
    completed?: boolean
  ) => {
    setProgressByLessonId((prev) => {
      const current = prev[lessonId];
      const next: Record<string, LessonProgressRecord> = {
        ...prev,
        [lessonId]: {
          lessonId,
          courseId,
          completed: completed ?? Boolean(current?.completed),
          watchedSeconds: Math.max(watchedSeconds, current?.watchedSeconds || 0),
        },
      };
      if (user?.uid) {
        persistSavedProgress(user.uid, next);
      }
      return next;
    });
  };

  const totalCartItemsCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const entitledProductIds = useMemo(
    () => new Set(entitlements.map((e) => e.productId)),
    [entitlements]
  );
  const selectedProduct =
    products.find((p) => p.id === selectedProductId) || publishedProducts[0];

  const renderProductCard = (product: CatalogProduct) => {
    const isCourse = product.type === 'course';
    const isEntitled = entitledProductIds.has(product.id);
    const isWishlisted = wishlistIds.includes(product.id);
    const isPhysical =
      product.format === 'physical_book' || product.format === 'hybrid_book';
    const cleanTitle = formatCleanTitle(product.title);
    const resumeLesson = isCourse && isEntitled
      ? getResumeLessonForCourse(
          product.id,
          lessons.filter((l) => l.courseId === product.id),
          progressByLessonId
        )
      : null;

    return (
      <article
        key={product.id}
        className="bg-white border border-[#E4DCCD] rounded-lg overflow-hidden flex flex-col justify-between transition-colors hover:border-[#C9BFA9]"
      >
        <div>
          {/* Distinct artwork framing: landscape 16:10 for courses, portrait 3:4 cover on matting for books */}
          <button
            type="button"
            onClick={() => handleOpenProductDetail(product.id)}
            aria-label={`View ${cleanTitle}`}
            className={`block w-full text-left overflow-hidden border-b border-[#E4DCCD] ${
              isCourse
                ? 'aspect-[16/10] bg-[#FAF7F2]'
                : 'bg-[#F3EDE2] px-8 py-5 flex items-center justify-center'
            }`}
          >
            {isCourse ? (
              <CoverArtwork product={product} className="w-full h-full" />
            ) : (
              <div className="w-full max-w-[168px] aspect-[3/4] mx-auto shadow-sm rounded-[3px] overflow-hidden">
                <CoverArtwork product={product} className="w-full h-full" />
              </div>
            )}
          </button>

          {/* Card Content */}
          <div className="p-5 space-y-2.5">
            <div className="flex items-start justify-between gap-2 text-xs">
              <div className="text-[#0F6B6E] font-medium leading-snug">
                <span>{getCollectionLabel(product.type)}</span>
                <span className="text-[#C9BFA9] mx-1.5" aria-hidden="true">
                  ·
                </span>
                <span className="text-[#52647A]">{product.category}</span>
              </div>
              <button
                type="button"
                aria-label={
                  isWishlisted
                    ? `Remove ${cleanTitle} from wishlist`
                    : `Save ${cleanTitle} to wishlist`
                }
                onClick={() => handleToggleWishlist(product.id)}
                className="p-1.5 -mt-1 -mr-1 rounded text-[#52647A] hover:text-[#991B1B] transition-colors shrink-0"
              >
                <Heart
                  className={`w-4 h-4 ${isWishlisted ? 'fill-[#991B1B] text-[#991B1B]' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <h3 className="font-display text-lg font-semibold text-[#10243E] leading-snug">
              <button
                type="button"
                onClick={() => handleOpenProductDetail(product.id)}
                className="text-left hover:text-[#0F6B6E] transition-colors"
              >
                {cleanTitle}
              </button>
            </h3>

            <p className="text-xs text-[#52647A] leading-relaxed">
              {isCourse ? 'Instructor' : 'Author'}:{' '}
              <span className="text-[#2C3E55] font-medium">{product.authorOrInstructor}</span>
              <span className="mx-1.5 text-[#C9BFA9]" aria-hidden="true">
                ·
              </span>
              <span>{product.language}</span>
            </p>

            <p className="text-xs text-[#52647A]">
              {getProductFormatLabel(product)}
              {isCourse && product.duration ? ` · ${product.duration}` : ''}
              {product.level ? ` · ${product.level}` : ''}
            </p>
          </div>
        </div>

        <div className="px-5 pb-5 pt-4 border-t border-[#E4DCCD]/80 bg-[#FAF7F2]/50 space-y-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-tabular text-xl font-bold text-[#10243E]">
              ₹{product.priceInr.toLocaleString('en-IN')}
            </span>
            {isEntitled && (
              <span className="text-xs font-semibold text-[#166534]">In your library</span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleOpenProductDetail(product.id)}
              className="min-h-[44px] px-3 py-2 bg-white border border-[#C9BFA9] hover:bg-[#FAF7F2] text-[#10243E] text-xs font-semibold rounded-md transition-colors whitespace-nowrap text-center"
            >
              {isCourse ? 'View syllabus' : 'View details'}
            </button>
            {isEntitled ? (
              <button
                type="button"
                onClick={() =>
                  handleOpenMyLearning(
                    isCourse ? product.id : undefined,
                    resumeLesson?.id,
                    isCourse ? 'courses' : 'books'
                  )
                }
                className="min-h-[44px] px-3 py-2 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap text-center"
              >
                {isCourse
                  ? resumeLesson
                    ? 'Continue learning'
                    : 'Open course'
                  : 'Open library'}
              </button>
            ) : (
              <button
                type="button"
                disabled={isPhysical && product.stock <= 0}
                onClick={() => handleAddToCart(product)}
                className="min-h-[44px] px-3 py-2 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs font-semibold rounded-md disabled:opacity-50 transition-colors whitespace-nowrap text-center"
              >
                {isPhysical && product.stock <= 0 ? 'Out of stock' : 'Add to cart'}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#10243E] overflow-x-clip">
      {/* Skip Link for Keyboard Navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#0F6B6E] focus:text-white focus:rounded-md focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Clean 3-Zone Editorial Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E4DCCD] px-3 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap min-w-0 shrink"
          >
            <img
              src="/logo.png"
              alt="Satya’s Education"
              className="w-7 h-7 sm:w-9 sm:h-9 object-contain rounded-md bg-white p-0.5 border border-[#E4DCCD] shrink-0"
            />
            <span className="font-display text-sm sm:text-lg font-semibold tracking-tight text-[#10243E] leading-none truncate">
              Satya’s Education
            </span>
          </a>

          {/* Zone 2: Primary Navigation (Desktop) */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center">
            <ul className="flex items-center gap-1">
              {[
                { id: 'home' as const, label: 'Home' },
                { id: 'courses' as const, label: 'Courses' },
                { id: 'catalog' as const, label: 'Catalogue' },
                ...(user ? [{ id: 'dashboard' as const, label: 'My Learning' }] : []),
                ...(user?.role === 'admin' ? [{ id: 'admin' as const, label: 'Admin' }] : []),
              ].map((item) => {
                const isActive = activeView === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.id === 'courses') {
                          setSelectedCategory('All');
                          setCollectionFilter('courses');
                          navigateTo('courses');
                          return;
                        }
                        if (item.id === 'catalog') {
                          setSelectedCategory('All');
                          setCollectionFilter('all');
                          navigateTo('catalog');
                          return;
                        }
                        if (item.id === 'dashboard') {
                          handleOpenMyLearning();
                          return;
                        }
                        navigateTo(item.id);
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`px-3.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'text-[#10243E] bg-[#F3EDE2] font-semibold'
                          : 'text-[#2C3E55] hover:text-[#10243E] hover:bg-[#F3EDE2]/60'
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Zone 3: Cart, Auth & Mobile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('cart')}
              aria-label={`Shopping cart with ${totalCartItemsCount} items`}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 min-h-[38px] sm:min-h-[40px] text-xs sm:text-sm font-semibold text-[#10243E] bg-white hover:bg-[#F3EDE2] border border-[#C9BFA9] rounded-md transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 text-[#0F6B6E]" aria-hidden="true" />
              <span className="hidden sm:inline">Cart</span>
              <span className="font-mono-tabular text-xs font-bold text-[#0F6B6E]">
                ({totalCartItemsCount})
              </span>
            </button>

            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenMyLearning()}
                  className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap"
                >
                  <span>My Learning</span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-[#2C3E55] hover:text-[#10243E] bg-white hover:bg-[#F3EDE2] border border-[#C9BFA9] rounded-md transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden md:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthModalMode('login');
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 min-h-[38px] sm:min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-[#0F6B6E] hover:bg-[#0B5558] rounded-md transition-colors whitespace-nowrap"
              >
                <LogIn className="hidden sm:inline w-4 h-4" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-1.5 sm:p-2 min-h-[38px] min-w-[38px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center text-[#10243E] bg-white hover:bg-[#F3EDE2] border border-[#C9BFA9] rounded-md transition-colors shrink-0"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="lg:hidden py-4 border-t border-[#E4DCCD] space-y-3 bg-[#FAF7F2]"
          >
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#52647A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search courses and books"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeView !== 'catalog' && activeView !== 'courses') {
                    setActiveView('catalog');
                  }
                }}
                placeholder="Search Python, Django, React, AWS, AI..."
                className="w-full pl-9 pr-3 py-2.5 bg-white text-sm border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>

            <ul className="space-y-1">
              {[
                { id: 'home' as const, label: 'Home' },
                { id: 'courses' as const, label: 'Recorded Courses' },
                { id: 'catalog' as const, label: 'Full Catalogue' },
                ...(user ? [{ id: 'dashboard' as const, label: 'My Learning' }] : []),
                ...(user?.role === 'admin' ? [{ id: 'admin' as const, label: 'Admin' }] : []),
              ].map((item) => {
                const isActive = activeView === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (item.id === 'courses') {
                          setSelectedCategory('All');
                          setCollectionFilter('courses');
                          navigateTo('courses');
                          return;
                        }
                        if (item.id === 'catalog') {
                          setSelectedCategory('All');
                          setCollectionFilter('all');
                          navigateTo('catalog');
                          return;
                        }
                        if (item.id === 'dashboard') {
                          handleOpenMyLearning();
                          return;
                        }
                        navigateTo(item.id);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 min-h-[44px] rounded-md text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#10243E] text-white font-semibold'
                          : 'text-[#10243E] hover:bg-[#F3EDE2]'
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="pt-3 border-t border-[#E4DCCD]">
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#52647A] truncate">
                    Signed in as <strong className="text-[#10243E]">{user.name}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleSignOut();
                    }}
                    className="px-3 py-2 text-xs font-semibold text-[#991B1B] bg-white border border-[#FECACA] rounded-md shrink-0"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAuthModalMode('login');
                      setAuthModalOpen(true);
                    }}
                    className="py-2.5 min-h-[44px] px-3 bg-[#0F6B6E] text-white text-sm font-semibold rounded-md"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAuthModalMode('register');
                      setAuthModalOpen(true);
                    }}
                    className="py-2.5 min-h-[44px] px-3 bg-white border border-[#10243E] text-[#10243E] text-sm font-semibold rounded-md"
                  >
                    Create account
                  </button>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* Subtle Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-6 sm:right-6 z-40 bg-[#10243E] text-white border border-[#E4DCCD]/25 px-4 py-3 rounded-lg shadow-lg text-xs sm:text-sm font-medium flex items-center gap-2.5 max-w-md sm:max-w-sm mx-auto sm:mx-0"
        >
          <CheckCircle2 className="w-4 h-4 text-[#8ED3D5] shrink-0" aria-hidden="true" />
          <span className="leading-snug">{toastMessage}</span>
        </div>
      )}

      {/* Main Content */}
      <main id="main-content" className="flex-1">
        {/* VIEW 1: HOMEPAGE */}
        {activeView === 'home' && (
          <div>
            {/* Editorial First Screen */}
            <section className="border-b border-[#E4DCCD] bg-[#FAF7F2] py-5 sm:py-12 lg:py-16">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-12 items-center">
                  {/* Left: Clear publisher proposition and two actions */}
                  <div className="lg:col-span-6 space-y-3.5 sm:space-y-5">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
                      Satya’s Education
                    </p>
                    <h1 className="font-display text-[28px] sm:text-4xl lg:text-[46px] font-semibold text-[#10243E] leading-[1.12] tracking-tight">
                      Recorded courses and books for learners.
                    </h1>
                    <p className="text-sm sm:text-base text-[#2C3E55] max-w-xl leading-relaxed">
                      Self-paced recorded courses in Python, Django, React, AWS DevOps, Generative
                      AI, and Agentic AI, alongside technical and children’s book collections.
                    </p>

                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('All');
                          setCollectionFilter('courses');
                          navigateTo('courses');
                        }}
                        className="min-h-[44px] px-3 sm:px-6 py-2.5 sm:py-3 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                        <span>Explore courses</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('All');
                          setCollectionFilter('books');
                          navigateTo('catalog');
                        }}
                        className="min-h-[44px] px-3 sm:px-6 py-2.5 sm:py-3 bg-white hover:bg-[#F3EDE2] text-[#10243E] border border-[#10243E] text-xs sm:text-sm font-semibold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F6B6E] shrink-0" aria-hidden="true" />
                        <span>Browse books</span>
                      </button>

                      {user && (
                        <button
                          type="button"
                          onClick={() => handleOpenMyLearning()}
                          className="min-h-[46px] px-4 py-3 text-sm font-semibold text-[#0F6B6E] hover:underline inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <span>Go to My Learning</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right: Real catalogue artwork showcase (compact on mobile so collections appear quickly) */}
                  <div className="lg:col-span-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {heroShowcaseProducts[0] && (
                        <button
                          type="button"
                          onClick={() => handleOpenProductDetail(heroShowcaseProducts[0].id)}
                          className="sm:col-span-2 group bg-white border border-[#E4DCCD] hover:border-[#C9BFA9] rounded-lg overflow-hidden text-left transition-colors"
                        >
                          <div className="aspect-[16/9] overflow-hidden border-b border-[#E4DCCD]">
                            <CoverArtwork
                              product={heroShowcaseProducts[0]}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="p-4 flex items-baseline justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs text-[#0F6B6E] font-medium">
                                {heroShowcaseProducts[0].category} · {heroShowcaseProducts[0].language}
                              </p>
                              <p className="font-display text-base font-semibold text-[#10243E] group-hover:text-[#0F6B6E] transition-colors mt-0.5 leading-snug">
                                {formatCleanTitle(heroShowcaseProducts[0].title)}
                              </p>
                            </div>
                            <span className="font-mono-tabular text-sm font-bold text-[#10243E] shrink-0">
                              ₹{heroShowcaseProducts[0].priceInr.toLocaleString('en-IN')}
                            </span>
                          </div>
                        </button>
                      )}

                      {heroShowcaseProducts.slice(1, 3).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleOpenProductDetail(item.id)}
                          className="hidden sm:flex flex-col group bg-white border border-[#E4DCCD] hover:border-[#C9BFA9] rounded-lg overflow-hidden text-left transition-colors"
                        >
                          <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#E4DCCD]">
                            <CoverArtwork product={item} className="w-full h-full" />
                          </div>
                          <div className="p-3.5 space-y-1">
                            <p className="text-[11px] text-[#0F6B6E] font-medium">
                              {item.category}
                            </p>
                            <p className="font-display text-sm font-semibold text-[#10243E] group-hover:text-[#0F6B6E] leading-snug">
                              {formatCleanTitle(item.title)}
                            </p>
                            <p className="font-mono-tabular text-xs font-bold text-[#10243E] pt-0.5">
                              ₹{item.priceInr.toLocaleString('en-IN')}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Collection Jump Strip (brings all 3 collections into view fast on mobile) */}
            <section className="bg-[#F3EDE2] border-b border-[#E4DCCD] py-4">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-mono-tabular uppercase tracking-wider text-[#52647A] font-semibold">
                  Collections
                </span>
                <div className="flex flex-wrap items-center gap-2 sm:gap-5 text-xs sm:text-sm font-semibold">
                  <a
                    href="#collection-courses"
                    className="text-[#10243E] hover:text-[#0F6B6E] transition-colors"
                  >
                    Recorded Courses ({recordedCourses.length})
                  </a>
                  <span className="text-[#C9BFA9]" aria-hidden="true">
                    ·
                  </span>
                  <a
                    href="#collection-engineering-books"
                    className="text-[#10243E] hover:text-[#0F6B6E] transition-colors"
                  >
                    Engineering Books ({engineeringBooks.length})
                  </a>
                  <span className="text-[#C9BFA9]" aria-hidden="true">
                    ·
                  </span>
                  <a
                    href="#collection-storybooks"
                    className="text-[#10243E] hover:text-[#0F6B6E] transition-colors"
                  >
                    Children’s Storybooks ({storybooks.length})
                  </a>
                </div>
              </div>
            </section>

            {/* COLLECTION 1: RECORDED COURSES */}
            <section
              id="collection-courses"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div className="space-y-1.5">
                  <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
                    Collection 01
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E]">
                    Recorded Courses
                  </h2>
                  <p className="text-sm text-[#52647A] max-w-2xl">
                    Modular self-paced recordings with structured syllabi, public free preview
                    lessons, and code notes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setCollectionFilter('courses');
                    navigateTo('courses');
                  }}
                  className="text-sm font-semibold text-[#0F6B6E] hover:underline inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                >
                  <span>View all courses</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recordedCourses.map(renderProductCard)}
              </div>
            </section>

            {/* COLLECTION 2: ENGINEERING BOOKS */}
            <section
              id="collection-engineering-books"
              className="border-t border-[#E4DCCD] bg-[#F3EDE2]/55 py-12 sm:py-16"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
                      Collection 02
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E]">
                      Engineering Books
                    </h2>
                    <p className="text-sm text-[#52647A] max-w-2xl">
                      Technical reference editions in print and digital formats covering software
                      architecture and applied computing.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setCollectionFilter('books');
                      navigateTo('catalog');
                    }}
                    className="text-sm font-semibold text-[#0F6B6E] hover:underline inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                  >
                    <span>Browse books in catalogue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {engineeringBooks.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {engineeringBooks.map(renderProductCard)}
                  </div>
                ) : (
                  <div className="bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <h3 className="font-display text-lg font-semibold text-[#10243E]">
                        No engineering book editions are currently published
                      </h3>
                      <p className="text-sm text-[#52647A] leading-relaxed">
                        Published engineering print and digital books added to the catalogue will
                        appear here with cover previews, format details, and ordering options.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('All');
                        setCollectionFilter('all');
                        navigateTo('catalog');
                      }}
                      className="px-4 py-2.5 min-h-[44px] bg-white border border-[#10243E] hover:bg-[#FAF7F2] text-[#10243E] text-xs sm:text-sm font-semibold rounded-md whitespace-nowrap self-start sm:self-auto transition-colors"
                    >
                      View full catalogue
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* COLLECTION 3: CHILDREN'S STORYBOOKS */}
            <section
              id="collection-storybooks"
              className="border-t border-[#E4DCCD] bg-[#FAF7F2] py-12 sm:py-16"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                  <div className="space-y-1.5">
                    <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
                      Collection 03
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E]">
                      Children’s Storybooks
                    </h2>
                    <p className="text-sm text-[#52647A] max-w-2xl">
                      Illustrated storybooks and early-reader editions published for young learners.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setCollectionFilter('storybooks');
                      navigateTo('catalog');
                    }}
                    className="text-sm font-semibold text-[#0F6B6E] hover:underline inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                  >
                    <span>Browse storybooks in catalogue</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {storybooks.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {storybooks.map(renderProductCard)}
                  </div>
                ) : (
                  <div className="bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <h3 className="font-display text-lg font-semibold text-[#10243E]">
                        No children’s storybooks are currently published
                      </h3>
                      <p className="text-sm text-[#52647A] leading-relaxed">
                        Published storybook editions added to the catalogue will appear here with
                        original cover artwork, language, and format details.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('contact')}
                      className="px-4 py-2.5 min-h-[44px] bg-white border border-[#C9BFA9] hover:bg-[#FAF7F2] text-[#10243E] text-xs sm:text-sm font-semibold rounded-md whitespace-nowrap self-start sm:self-auto transition-colors"
                    >
                      Contact publisher desk
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Subject Tracks Index */}
            <section className="border-t border-[#E4DCCD] bg-[#F3EDE2]/60 py-12 sm:py-14">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#10243E]">
                    Browse by subject track
                  </h2>
                  <p className="text-sm text-[#52647A] mt-1">
                    Filter the catalogue directly by technology or subject discipline.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCollectionFilter('all');
                        setSelectedCategory(cat.name);
                        navigateTo('catalog');
                      }}
                      className="px-3.5 py-2 min-h-[40px] bg-white hover:bg-[#0F6B6E] hover:text-white hover:border-[#0F6B6E] border border-[#C9BFA9] text-[#10243E] text-xs sm:text-sm font-medium rounded-md transition-colors"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* VIEW 2: CATALOGUE & COURSES */}
        {(activeView === 'catalog' || activeView === 'courses') && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
            <div className="border-b border-[#E4DCCD] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
                  {activeView === 'courses' ? 'Recorded Courses' : 'Full Catalogue'}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E]">
                  {activeView === 'courses'
                    ? 'Recorded Technology Courses'
                    : 'Courses & Books Catalogue'}
                </h1>
                <p className="text-sm text-[#52647A]">
                  {loadingCatalog
                    ? 'Loading catalogue...'
                    : `Showing ${filteredProducts.length} of ${publishedProducts.length} published items.`}
                </p>
              </div>

              {/* Search Input */}
              <div className="relative w-full md:w-80">
                <Search
                  className="w-4 h-4 text-[#52647A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="catalogue-search-input"
                  type="search"
                  aria-label="Search catalogue by title, topic, or author"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search title, topic, author, or language..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white text-sm text-[#10243E] border border-[#C9BFA9] rounded-md"
                />
              </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white border border-[#E4DCCD] rounded-lg p-4 sm:p-5 space-y-4">
              {/* Collection Tabs (on Catalogue view) */}
              {activeView === 'catalog' && (
                <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-[#E4DCCD]">
                  <span className="text-xs font-semibold text-[#52647A] mr-1 inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Collection:</span>
                  </span>
                  {(
                    [
                      { id: 'all', label: `All (${publishedProducts.length})` },
                      { id: 'courses', label: `Recorded Courses (${recordedCourses.length})` },
                      { id: 'books', label: `Engineering Books (${engineeringBooks.length})` },
                      { id: 'storybooks', label: `Children’s Storybooks (${storybooks.length})` },
                    ] as const
                  ).map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setCollectionFilter(col.id)}
                      className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-md transition-colors ${
                        collectionFilter === col.id
                          ? 'bg-[#10243E] text-white'
                          : 'bg-[#FAF7F2] border border-[#E4DCCD] text-[#2C3E55] hover:border-[#C9BFA9]'
                      }`}
                    >
                      {col.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Subject Tracks + Selects */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('All')}
                    className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-md transition-colors ${
                      selectedCategory === 'All'
                        ? 'bg-[#0F6B6E] text-white'
                        : 'bg-[#FAF7F2] border border-[#E4DCCD] text-[#2C3E55] hover:border-[#C9BFA9]'
                    }`}
                  >
                    All tracks
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.name)}
                      className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-md transition-colors ${
                        selectedCategory === cat.name
                          ? 'bg-[#0F6B6E] text-white font-semibold'
                          : 'bg-[#FAF7F2] border border-[#E4DCCD] text-[#2C3E55] hover:border-[#C9BFA9]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
                  <select
                    aria-label="Filter by price tier"
                    value={priceFilter}
                    onChange={(e) => setPriceFilter(e.target.value as CoursePriceTierFilter)}
                    className="px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                  >
                    <option value="all">All prices</option>
                    <option value="10000">₹10,000</option>
                    <option value="20000">₹20,000</option>
                    <option value="50000">₹50,000</option>
                  </select>

                  <select
                    aria-label="Filter by level"
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value as CatalogLevelFilter)}
                    className="px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                  >
                    <option value="all">All levels</option>
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>

                  <select
                    aria-label="Sort catalogue"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
                    className="px-3 py-2 text-xs bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="title">Title: A to Z</option>
                  </select>
                </div>
              </div>

              {hasActiveFilters && (
                <div className="flex items-center justify-between pt-3 border-t border-[#E4DCCD] text-xs">
                  <span className="text-[#52647A]">
                    Active filters applied ({filteredProducts.length} matching)
                  </span>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="font-semibold text-[#0F6B6E] hover:underline"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>

            {/* Catalogue Results or Empty State */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-[#E4DCCD] rounded-lg p-10 sm:p-14 text-center space-y-4">
                <BookOpen className="w-8 h-8 text-[#52647A] mx-auto" aria-hidden="true" />
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="font-display text-xl font-semibold text-[#10243E]">
                    No items match your current search or filters
                  </h2>
                  <p className="text-sm text-[#52647A] leading-relaxed">
                    Try adjusting your search keywords, switching collections, or resetting all
                    active filters.
                  </p>
                </div>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-5 py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md transition-colors"
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map(renderProductCard)}
              </div>
            )}
          </section>
        )}

        {/* VIEW 3: COURSE & BOOK DETAIL */}
        {activeView === 'product-detail' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            courseDetails={courseDetailsMap[selectedProduct.id]}
            lessons={lessons}
            isEntitled={entitledProductIds.has(selectedProduct.id)}
            isWishlisted={wishlistIds.includes(selectedProduct.id)}
            progressByLessonId={progressByLessonId}
            onBack={() => navigateTo('catalog')}
            onAddToCart={handleAddToCart}
            onBuyNow={handleBuyNow}
            onToggleWishlist={handleToggleWishlist}
            onOpenCoursePlayer={(productId, lessonId) =>
              handleOpenMyLearning(productId, lessonId, 'courses')
            }
          />
        )}

        {/* VIEW 4: CART & CHECKOUT */}
        {activeView === 'cart' && (
          <CartCheckoutView
            cart={cart}
            products={products}
            user={user}
            savedAddresses={savedAddresses}
            onUpdateQuantity={(productId, quantity) => {
              if (quantity <= 0) {
                setCart((prev) => prev.filter((item) => item.productId !== productId));
                return;
              }
              setCart((prev) =>
                prev.map((item) =>
                  item.productId === productId ? { ...item, quantity } : item
                )
              );
            }}
            onRemoveItem={(productId) =>
              setCart((prev) => prev.filter((item) => item.productId !== productId))
            }
            onClearCart={() => setCart([])}
            onRequireAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
            onSaveAddress={(newAddr) => {
              const created: SavedAddressRecord = {
                ...newAddr,
                id: `addr_${Date.now()}`,
                userId: user?.uid || 'guest',
              };
              setSavedAddresses((prev) => [...prev, created]);
              return created;
            }}
            onOrderCompleted={async () => {
              await fetchUserLibraryFromServer(user);
            }}
            onNavigateCatalog={() => navigateTo('catalog')}
            onOpenLearning={(courseId) => handleOpenMyLearning(courseId, undefined, 'courses')}
            onOpenOrders={() => handleOpenMyLearning(undefined, undefined, 'orders')}
          />
        )}

        {/* VIEW 5: STUDENT LEARNING AREA (MY LEARNING) */}
        {activeView === 'dashboard' &&
          (user ? (
            <UserDashboardView
              user={user}
              products={products}
              lessons={lessons}
              orders={orders}
              entitlements={entitlements}
              wishlistIds={wishlistIds}
              addresses={savedAddresses}
              progressByLessonId={progressByLessonId}
              initialTab={dashboardInitialTab}
              initialCourseId={dashboardInitialCourseId}
              initialLessonId={dashboardInitialLessonId}
              onUpdateProfile={(name, phone) => {
                setUser((prev) => (prev ? { ...prev, name, phone } : null));
              }}
              onRefreshSession={async () => {
                if (auth.currentUser) {
                  const synced = await buildAndSyncFirebaseUserSession(auth.currentUser);
                  setUser(synced);
                }
              }}
              onRefreshLibrary={async () => {
                await fetchUserLibraryFromServer(user);
              }}
              onToggleLessonCompleted={handleToggleLessonCompleted}
              onUpdateLessonProgress={handleUpdateLessonProgress}
              onSaveAddress={(newAddr) => {
                const created: SavedAddressRecord = {
                  ...newAddr,
                  id: `addr_${Date.now()}`,
                  userId: user.uid,
                };
                setSavedAddresses((prev) => [...prev, created]);
                return created;
              }}
              onDeleteAddress={(id) =>
                setSavedAddresses((prev) => prev.filter((a) => a.id !== id))
              }
              onRemoveWishlist={handleToggleWishlist}
              onAddToCart={handleAddToCart}
              onBrowseCatalog={() => {
                setCollectionFilter('courses');
                navigateTo('courses');
              }}
              onLogout={handleSignOut}
            />
          ) : (
            <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
              <div className="bg-white border border-[#E4DCCD] rounded-lg p-8 space-y-4">
                <h1 className="font-display text-2xl font-semibold text-[#10243E]">
                  Sign in to open My Learning
                </h1>
                <p className="text-sm text-[#52647A] leading-relaxed">
                  Sign in with the account used at checkout to open your purchased courses, check
                  order confirmation status, and access lesson recordings.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode('login');
                    setAuthModalOpen(true);
                  }}
                  className="px-6 py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md transition-colors"
                >
                  Sign in to student account
                </button>
              </div>
            </div>
          ))}

        {/* VIEW 6: ADMIN PANEL */}
        {activeView === 'admin' && (
          <AdminDashboardView
            user={user}
            products={products}
            categories={categories}
            lessons={lessons}
            banners={banners}
            onRefreshCatalog={fetchCatalogFromServer}
            onNavigateHome={() => navigateTo('home')}
          />
        )}

        {/* VIEW 7: STATIC & LEGAL POLICY PAGES */}
        {(activeView === 'about' ||
          activeView === 'contact' ||
          activeView === 'privacy' ||
          activeView === 'terms' ||
          activeView === 'refund' ||
          activeView === 'cancellation') && <StaticAndGuideViews page={activeView} />}
      </main>

      {/* Consistent Publisher Footer */}
      <footer className="bg-[#10243E] text-slate-300 border-t border-[#1D3554] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Satya’s Education"
                className="w-9 h-9 object-contain rounded-md bg-white p-0.5 shrink-0"
              />
              <span className="font-display text-base font-semibold text-white">
                {BUSINESS_COMPLIANCE_INFO.tradeName}
              </span>
            </div>
            <p className="text-slate-300 leading-relaxed">
              Operated by <strong className="text-white">{BUSINESS_COMPLIANCE_INFO.legalName}</strong>.
              Recorded technology courses and educational books.
            </p>
            <div className="pt-1 text-[11px] text-slate-300 space-y-1">
              <p>
                <strong className="text-white">Registered Office:</strong>{' '}
                {BUSINESS_COMPLIANCE_INFO.registeredAddress}
              </p>
              <p>
                <strong className="text-white">Email:</strong>{' '}
                {BUSINESS_COMPLIANCE_INFO.supportEmail}
              </p>
              <p>
                <strong className="text-white">Helpline:</strong>{' '}
                {BUSINESS_COMPLIANCE_INFO.supportPhone} ({BUSINESS_COMPLIANCE_INFO.workingHours})
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-semibold text-white uppercase tracking-wider text-[11px]">
              Catalogue &amp; Learning
            </h3>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCollectionFilter('courses');
                    navigateTo('courses');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Recorded Courses
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCollectionFilter('all');
                    navigateTo('catalog');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Full Catalogue
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenMyLearning()}
                  className="hover:text-white transition-colors"
                >
                  My Learning
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-semibold text-white uppercase tracking-wider text-[11px]">
              Information &amp; Policies
            </h3>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('about')}
                  className="hover:text-white transition-colors"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('contact')}
                  className="hover:text-white transition-colors"
                >
                  Contact Support &amp; Address
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('privacy')}
                  className="hover:text-white transition-colors"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('terms')}
                  className="hover:text-white transition-colors"
                >
                  Terms &amp; Conditions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('refund')}
                  className="hover:text-white transition-colors"
                >
                  Refund Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('cancellation')}
                  className="hover:text-white transition-colors"
                >
                  Cancellation Policy
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="font-semibold text-white uppercase tracking-wider text-[11px]">
              Administration
            </h3>
            <ul className="space-y-2">
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('admin')}
                  className="hover:text-white transition-colors"
                >
                  Admin Console
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 py-6 px-4 sm:px-6 lg:px-8 text-center text-xs text-slate-300 space-y-1.5">
          <p className="font-medium text-white">{BUSINESS_COMPLIANCE_INFO.operatedByStatement}</p>
          <p>
            © {new Date().getFullYear()} {BUSINESS_COMPLIANCE_INFO.tradeName}. All rights reserved.
            All prices listed in Indian Rupees (INR - ₹).
          </p>
          <p className="text-[11px] text-slate-400 pt-1">Website maker: Pediredla Tarunraj</p>
        </div>
      </footer>

      {/* Authentication Modal */}
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSessionAuthenticated={(session) => {
          setUser(session);
          showToast(`Signed in as ${session.name}.`);
        }}
      />
    </div>
  );
}
