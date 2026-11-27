import React, { useState } from 'react';
import {
  Trash2,
  Plus,
  Minus,
  ShieldCheck,
  Truck,
  CheckCircle2,
  AlertCircle,
  Clock,
  CreditCard,
  ArrowRight,
  RefreshCw,
  BookOpen,
} from 'lucide-react';
import type { CatalogProduct } from '../utils/commerceRules';
import type { ActiveUserSession } from './AuthModal';
import { CoverArtwork, formatCleanTitle } from './CoverArtwork';
import { getClientAuthHeaders } from '../utils/apiAuth';
import {
  classifyVerificationOutcome,
  getProductFormatLabel,
  type CheckoutStatusScreen,
} from '../utils/catalogHelpers';

declare global {
  interface Window {
    Cashfree?: (config: { mode: 'sandbox' | 'production' }) => {
      checkout: (options: {
        paymentSessionId: string;
        redirectTarget?: '_modal' | '_self';
      }) => Promise<{
        error?: { message?: string };
        redirect?: boolean;
        paymentDetails?: unknown;
      }>;
    };
  }
}

export interface CartItemState {
  productId: string;
  quantity: number;
}

export interface SavedAddressRecord {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

interface CheckoutOutcomeDetails {
  status: Exclude<CheckoutStatusScreen, 'idle'>;
  orderId?: string;
  amountInr?: number;
  firstCourseId?: string;
  itemSummary?: string;
  message: string;
}

interface CartCheckoutViewProps {
  cart: CartItemState[];
  products: CatalogProduct[];
  user: ActiveUserSession | null;
  savedAddresses: SavedAddressRecord[];
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onRequireAuth: () => void;
  onSaveAddress: (addr: Omit<SavedAddressRecord, 'id' | 'userId'>) => SavedAddressRecord;
  onOrderCompleted: () => Promise<void>;
  onNavigateCatalog: () => void;
  onOpenLearning?: (courseId?: string) => void;
  onOpenOrders?: () => void;
}

export const CartCheckoutView: React.FC<CartCheckoutViewProps> = ({
  cart,
  products,
  user,
  savedAddresses,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onRequireAuth,
  onSaveAddress,
  onOrderCompleted,
  onNavigateCatalog,
  onOpenLearning,
  onOpenOrders,
}) => {
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'NETBANKING'>('UPI');
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    savedAddresses.find((a) => a.isDefault)?.id || savedAddresses[0]?.id || ''
  );
  const [showNewAddressForm, setShowNewAddressForm] = useState(savedAddresses.length === 0);

  const [fullName, setFullName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');

  const [addressValidationError, setAddressValidationError] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<CheckoutOutcomeDetails | null>(null);

  const detailedItems = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      const effectiveQty = product.format === 'recorded_course' ? 1 : item.quantity;
      return {
        product,
        quantity: effectiveQty,
        lineTotalInr: product.priceInr * effectiveQty,
        requiresShipping:
          product.format === 'physical_book' || product.format === 'hybrid_book',
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotalInr = detailedItems.reduce((sum, item) => sum + item.lineTotalInr, 0);
  const hasPhysicalItems = detailedItems.some((item) => item.requiresShipping);
  const discountInr =
    appliedCoupon.trim().toUpperCase() === 'SATYA20' ? Math.round(subtotalInr * 0.2) : 0;
  const discountedSubtotal = Math.max(0, subtotalInr - discountInr);
  const shippingInr = hasPhysicalItems ? (discountedSubtotal >= 999 ? 0 : 79) : 0;
  const totalAmountInr = discountedSubtotal + shippingInr;
  const firstCartCourseId = detailedItems.find((i) => i.product.type === 'course')?.product.id;

  const handleSaveNewAddress = (e: React.FormEvent) => {
    e.preventDefault();
    setAddressValidationError(null);
    if (
      fullName.trim().length < 2 ||
      phone.trim().length < 6 ||
      line1.trim().length < 3 ||
      city.trim().length < 2 ||
      stateName.trim().length < 2 ||
      postalCode.trim().length < 4
    ) {
      setAddressValidationError(
        'Please complete all required delivery address fields (Name, Phone, Street Address, City, State, and PIN Code).'
      );
      return;
    }

    const created = onSaveAddress({
      fullName: fullName.trim(),
      phone: phone.trim(),
      line1: line1.trim(),
      line2: line2.trim(),
      city: city.trim(),
      state: stateName.trim(),
      postalCode: postalCode.trim(),
      isDefault: savedAddresses.length === 0,
    });
    setSelectedAddressId(created.id);
    setShowNewAddressForm(false);
  };

  const verifyPaymentWithBackend = async (
    orderIdToVerify: string,
    snapshotAmount?: number,
    snapshotCourseId?: string,
    snapshotSummary?: string
  ) => {
    setCheckoutLoading(true);
    try {
      const authHeaders = await getClientAuthHeaders(user);
      const verifyRes = await fetch('/api/payments/cashfree/verify', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ orderId: orderIdToVerify }),
      });

      const verifyData = await verifyRes.json();
      const classified = classifyVerificationOutcome({
        ok: verifyRes.ok,
        verified: verifyData?.verified,
        cashfreeOrderStatus: verifyData?.cashfreeOrderStatus,
      });

      if (classified === 'confirmed') {
        setPendingOrderId(null);
        onClearCart();
        await onOrderCompleted();
        setOutcome({
          status: 'confirmed',
          orderId: verifyData.order?.id || orderIdToVerify,
          amountInr: verifyData.order?.totalAmountInr ?? snapshotAmount ?? totalAmountInr,
          firstCourseId: snapshotCourseId || firstCartCourseId,
          itemSummary: verifyData.order?.itemSummary || snapshotSummary,
          message:
            'Your payment has been verified with Cashfree. Your purchased courses and digital items are now ready in My Learning.',
        });
        return;
      }

      if (classified === 'failed') {
        setPendingOrderId(null);
        await onOrderCompleted();
        setOutcome({
          status: 'failed',
          orderId: orderIdToVerify,
          amountInr: snapshotAmount ?? totalAmountInr,
          message:
            verifyData?.error ||
            'Payment was not completed or expired with Cashfree. Your cart items are still saved so you can try again.',
        });
        return;
      }

      // Pending status
      setPendingOrderId(orderIdToVerify);
      await onOrderCompleted();
      setOutcome({
        status: 'pending',
        orderId: orderIdToVerify,
        amountInr: snapshotAmount ?? totalAmountInr,
        message:
          verifyData?.error ||
          'Cashfree has not confirmed this payment yet. Access unlocks automatically once payment is confirmed.',
      });
    } catch (err) {
      setOutcome({
        status: 'pending',
        orderId: orderIdToVerify,
        amountInr: snapshotAmount ?? totalAmountInr,
        message:
          err instanceof Error
            ? `We could not verify payment right now (${err.message}). Please re-check status below or review your order in My Learning → Orders.`
            : 'Network interruption while checking payment status. You can re-check below or view status in My Learning → Orders.',
      });
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handlePlaceOrder = async () => {
    setAddressValidationError(null);
    setOutcome(null);

    if (!user) {
      onRequireAuth();
      return;
    }

    let resolvedAddress = savedAddresses.find((a) => a.id === selectedAddressId);
    if (hasPhysicalItems && !resolvedAddress) {
      if (
        fullName.trim().length >= 2 &&
        line1.trim().length >= 3 &&
        city.trim().length >= 2 &&
        postalCode.trim().length >= 4
      ) {
        resolvedAddress = onSaveAddress({
          fullName: fullName.trim(),
          phone: phone.trim() || user.phone || '9876543210',
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          state: stateName.trim() || 'Andhra Pradesh',
          postalCode: postalCode.trim(),
          isDefault: true,
        });
        setSelectedAddressId(resolvedAddress.id);
      } else {
        setAddressValidationError(
          'Your cart includes a physical book. Please save a complete Indian delivery address before continuing to payment.'
        );
        return;
      }
    }

    const orderSnapshotAmount = totalAmountInr;
    const orderSnapshotCourseId = firstCartCourseId;
    const orderSnapshotSummary = detailedItems
      .map((i) => `${formatCleanTitle(i.product.title)} (x${i.quantity})`)
      .join(', ');

    setCheckoutLoading(true);
    try {
      const authHeaders = await getClientAuthHeaders(user);

      // Step 1: Create Pending Order and Request Cashfree Payment Session
      const response = await fetch('/api/payments/cashfree/create-order', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          cartItems: cart,
          couponCode: appliedCoupon,
          shippingAddress: resolvedAddress,
          customerName: user.name,
          customerEmail: user.email,
          customerPhone: resolvedAddress?.phone || user.phone || '9876543210',
          paymentMethod,
          returnUrl: window.location.origin,
        }),
      });

      const data = await response.json();
      const confirmedOrderId =
        typeof data?.order?.id === 'string' ? data.order.id.trim() : '';
      const confirmedCashfreeOrderId =
        typeof data?.order?.cashfreeOrderId === 'string' &&
        data.order.cashfreeOrderId.trim()
          ? data.order.cashfreeOrderId.trim()
          : typeof data?.cashfreeOrderId === 'string'
          ? data.cashfreeOrderId.trim()
          : '';
      const confirmedSessionId =
        typeof data?.paymentSessionId === 'string' ? data.paymentSessionId.trim() : '';

      if (
        !response.ok ||
        data?.checkoutInitialized === false ||
        !confirmedOrderId ||
        !confirmedSessionId ||
        !confirmedCashfreeOrderId
      ) {
        setPendingOrderId(null);
        await onOrderCompleted();
        setOutcome({
          status: 'failed',
          amountInr: orderSnapshotAmount,
          message:
            data?.error ||
            'Could not start Cashfree checkout session. Please verify gateway settings or try again.',
        });
        return;
      }

      setPendingOrderId(confirmedOrderId);

      // Step 2: Launch Official Cashfree v3 Modal Checkout
      if (typeof window.Cashfree !== 'function') {
        setOutcome({
          status: 'failed',
          orderId: confirmedOrderId,
          amountInr: orderSnapshotAmount,
          message:
            'Cashfree Checkout SDK did not load in the browser. Please check your connection and refresh.',
        });
        return;
      }

      const cashfree = window.Cashfree({
        mode: data.cashfreeMode === 'sandbox' ? 'sandbox' : 'production',
      });

      const checkoutResult = await cashfree.checkout({
        paymentSessionId: confirmedSessionId,
        redirectTarget: '_modal',
      });

      if (checkoutResult?.error) {
        await onOrderCompleted();
        setOutcome({
          status: 'pending',
          orderId: confirmedOrderId,
          amountInr: orderSnapshotAmount,
          message:
            checkoutResult.error.message ||
            `Payment window closed before confirmation for Order ${confirmedOrderId}. If money was debited, re-check payment status below or visit My Learning → Orders.`,
        });
        return;
      }

      // Step 3: Independently Verify Payment Status on Backend with Cashfree Server API
      await verifyPaymentWithBackend(
        confirmedOrderId,
        orderSnapshotAmount,
        orderSnapshotCourseId,
        orderSnapshotSummary
      );
    } catch (err) {
      setOutcome({
        status: 'failed',
        amountInr: orderSnapshotAmount,
        message:
          err instanceof Error
            ? err.message
            : 'Network error while connecting to the payment service.',
      });
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <div className="mb-8 border-b border-[#E4DCCD] pb-5">
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E]">
          Cart & checkout
        </h1>
        <p className="text-sm text-[#52647A] mt-1">
          Review your items and complete payment in Indian Rupees (₹) via Cashfree.
        </p>
      </div>

      {/* DISTINCT STATUS SCREEN 1: PAYMENT CONFIRMED */}
      {outcome?.status === 'confirmed' && (
        <section
          role="status"
          aria-labelledby="payment-confirmed-heading"
          className="mb-8 bg-white border border-[#A7F3D0] rounded-xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#ECFDF5] text-[#166534] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#166534]">Payment confirmed</p>
              <h2
                id="payment-confirmed-heading"
                className="font-display text-xl sm:text-2xl font-semibold text-[#10243E]"
              >
                Order {outcome.orderId} is confirmed
              </h2>
              <p className="text-sm text-[#2C3E55] leading-relaxed">{outcome.message}</p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-[#FAF7F2] border border-[#E4DCCD] text-xs">
            <div>
              <dt className="text-[#52647A]">Order reference</dt>
              <dd className="font-mono-tabular font-semibold text-[#10243E] mt-0.5">
                {outcome.orderId}
              </dd>
            </div>
            {typeof outcome.amountInr === 'number' && (
              <div>
                <dt className="text-[#52647A]">Amount paid</dt>
                <dd className="font-mono-tabular font-semibold text-[#10243E] mt-0.5">
                  ₹{outcome.amountInr.toLocaleString('en-IN')}
                </dd>
              </div>
            )}
            {outcome.itemSummary && (
              <div>
                <dt className="text-[#52647A]">Items</dt>
                <dd className="font-medium text-[#10243E] mt-0.5">{outcome.itemSummary}</dd>
              </div>
            )}
          </dl>

          <div className="flex flex-wrap gap-3">
            {onOpenLearning && (
              <button
                type="button"
                onClick={() => onOpenLearning(outcome.firstCourseId)}
                className="min-h-[44px] px-5 py-2.5 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2"
              >
                <BookOpen className="w-4 h-4" />
                <span>{outcome.firstCourseId ? 'Open course' : 'Go to My Learning'}</span>
              </button>
            )}
            {onOpenOrders && (
              <button
                type="button"
                onClick={onOpenOrders}
                className="min-h-[44px] px-5 py-2.5 bg-white hover:bg-[#F3EDE2] text-[#10243E] border border-[#C9BFA9] text-sm font-semibold rounded-lg transition-colors"
              >
                View order
              </button>
            )}
          </div>
        </section>
      )}

      {/* DISTINCT STATUS SCREEN 2: PAYMENT PENDING */}
      {outcome?.status === 'pending' && (
        <section
          role="status"
          aria-labelledby="payment-pending-heading"
          className="mb-8 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-[#92400E] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#92400E]">Payment pending confirmation</p>
              <h2
                id="payment-pending-heading"
                className="font-display text-xl font-semibold text-[#10243E]"
              >
                Waiting for Cashfree confirmation
                {outcome.orderId ? ` (${outcome.orderId})` : ''}
              </h2>
              <p className="text-sm text-[#2C3E55] leading-relaxed">{outcome.message}</p>
              <p className="text-xs text-[#92400E] leading-relaxed pt-1">
                Where to check later: Sign in and open <strong>My Learning → Orders</strong> to view live payment status for this order. Course access unlocks automatically once Cashfree marks the payment as paid.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {pendingOrderId && (
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={() => verifyPaymentWithBackend(pendingOrderId, outcome.amountInr)}
                className="min-h-[44px] px-4 py-2.5 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 disabled:opacity-60"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Re-check payment status</span>
              </button>
            )}
            {onOpenOrders && (
              <button
                type="button"
                onClick={onOpenOrders}
                className="min-h-[44px] px-4 py-2.5 bg-white hover:bg-[#FEF3C7] text-[#10243E] border border-[#D9B86C] text-xs sm:text-sm font-semibold rounded-lg transition-colors"
              >
                Check in My Orders
              </button>
            )}
          </div>
        </section>
      )}

      {/* DISTINCT STATUS SCREEN 3: PAYMENT FAILED */}
      {outcome?.status === 'failed' && (
        <section
          role="alert"
          aria-labelledby="payment-failed-heading"
          className="mb-8 bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#991B1B] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#991B1B]">Payment unsuccessful</p>
              <h2
                id="payment-failed-heading"
                className="font-display text-xl font-semibold text-[#10243E]"
              >
                We could not complete your payment
              </h2>
              <p className="text-sm text-[#7F1D1D] leading-relaxed">{outcome.message}</p>
              <p className="text-xs text-[#7F1D1D]">
                Your selected items remain in your cart below. No access has been granted for an unpaid order.
              </p>
            </div>
          </div>

          {detailedItems.length > 0 && (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={handlePlaceOrder}
                className="min-h-[44px] px-4 py-2.5 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
              >
                Try payment again
              </button>
              {onOpenOrders && (
                <button
                  type="button"
                  onClick={onOpenOrders}
                  className="min-h-[44px] px-4 py-2.5 bg-white hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5] text-xs sm:text-sm font-semibold rounded-lg transition-colors"
                >
                  View order history
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {detailedItems.length === 0 ? (
        outcome?.status === 'confirmed' ? null : (
          <div className="bg-white border border-[#E4DCCD] rounded-xl p-10 sm:p-12 text-center max-w-xl mx-auto space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#10243E]">
              Your cart is empty
            </h2>
            <p className="text-sm text-[#52647A] leading-relaxed">
              Browse the catalogue to add recorded technology courses or educational books to your cart.
            </p>
            <div>
              <button
                type="button"
                onClick={onNavigateCatalog}
                className="min-h-[44px] px-5 py-2.5 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2"
              >
                <span>Browse catalogue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 columns: Cart Items + Delivery Address (only if physical items) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-[#E4DCCD] rounded-xl divide-y divide-[#EFE9DC]">
              {detailedItems.map(({ product, quantity, lineTotalInr, requiresShipping }) => {
                const isCourse = product.type === 'course';
                const cleanTitle = formatCleanTitle(product.title);
                return (
                  <div
                    key={product.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      <div
                        className={`rounded-lg overflow-hidden border border-[#E4DCCD] shrink-0 hidden sm:block ${
                          isCourse ? 'w-28 aspect-[16/10]' : 'w-16 aspect-[3/4]'
                        }`}
                      >
                        <CoverArtwork product={product} compact className="w-full h-full" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs text-[#52647A]">
                          <span>{product.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{getProductFormatLabel(product)}</span>
                        </p>
                        <h3 className="text-sm sm:text-base font-semibold text-[#10243E] leading-snug">
                          {cleanTitle}
                        </h3>
                        <p className="text-xs text-[#52647A]">
                          {product.authorOrInstructor} ·{' '}
                          {requiresShipping ? 'Physical delivery' : 'Online access in My Learning'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-3 sm:pt-0 border-t border-[#EFE9DC] sm:border-t-0">
                      {product.format !== 'recorded_course' ? (
                        <div className="flex items-center border border-[#C9BFA9] rounded-lg bg-[#FAF7F2]">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${cleanTitle}`}
                            onClick={() => onUpdateQuantity(product.id, Math.max(1, quantity - 1))}
                            className="w-10 h-10 flex items-center justify-center text-[#2C3E55] hover:text-[#10243E]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono-tabular font-semibold text-[#10243E]">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${cleanTitle}`}
                            onClick={() =>
                              onUpdateQuantity(product.id, Math.min(product.stock, quantity + 1))
                            }
                            className="w-10 h-10 flex items-center justify-center text-[#2C3E55] hover:text-[#10243E]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#52647A]">1 learner license</span>
                      )}

                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-base font-semibold text-[#10243E] min-w-[80px] text-right">
                          ₹{lineTotalInr.toLocaleString('en-IN')}
                        </span>

                        <button
                          type="button"
                          aria-label={`Remove ${cleanTitle} from cart`}
                          onClick={() => onRemoveItem(product.id)}
                          className="w-10 h-10 flex items-center justify-center rounded-lg text-[#52647A] hover:text-[#991B1B] hover:bg-[#FEF2F2] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Physical Book Delivery Address Section */}
            {hasPhysicalItems && (
              <div className="bg-white border border-[#E4DCCD] rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-[#0F6B6E]" />
                    <h2 className="font-display text-lg font-semibold text-[#10243E]">
                      Delivery address
                    </h2>
                  </div>
                  {savedAddresses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowNewAddressForm(!showNewAddressForm)}
                      className="text-xs font-semibold text-[#0F6B6E] hover:underline"
                    >
                      {showNewAddressForm ? 'Use saved address' : 'Add new address'}
                    </button>
                  )}
                </div>

                {addressValidationError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
                  >
                    {addressValidationError}
                  </div>
                )}

                {savedAddresses.length > 0 && !showNewAddressForm && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {savedAddresses.map((addr) => (
                      <label
                        key={addr.id}
                        className={`p-4 rounded-lg border cursor-pointer transition-colors block ${
                          selectedAddressId === addr.id
                            ? 'border-[#0F6B6E] bg-[#E6F3F3]/35'
                            : 'border-[#E4DCCD] hover:border-[#C9BFA9]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-semibold text-[#10243E]">
                            {addr.fullName}
                          </span>
                          <input
                            type="radio"
                            name="deliveryAddress"
                            checked={selectedAddressId === addr.id}
                            onChange={() => setSelectedAddressId(addr.id)}
                          />
                        </div>
                        <p className="text-xs text-[#2C3E55]">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ''}
                        </p>
                        <p className="text-xs text-[#2C3E55]">
                          {addr.city}, {addr.state} - {addr.postalCode}
                        </p>
                        <p className="text-xs text-[#52647A] mt-1 font-mono-tabular">
                          {addr.phone}
                        </p>
                      </label>
                    ))}
                  </div>
                )}

                {(showNewAddressForm || savedAddresses.length === 0) && (
                  <form
                    onSubmit={handleSaveNewAddress}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    <div>
                      <label
                        htmlFor="ship-fullname"
                        className="block text-xs font-semibold text-[#10243E] mb-1.5"
                      >
                        Recipient full name
                      </label>
                      <input
                        id="ship-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Full name"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#C9BFA9] rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ship-phone"
                        className="block text-xs font-semibold text-[#10243E] mb-1.5"
                      >
                        Mobile number
                      </label>
                      <input
                        id="ship-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 9876543210"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#C9BFA9] rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="ship-line1"
                        className="block text-xs font-semibold text-[#10243E] mb-1.5"
                      >
                        Street address
                      </label>
                      <input
                        id="ship-line1"
                        type="text"
                        value={line1}
                        onChange={(e) => setLine1(e.target.value)}
                        placeholder="House no., building, street"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#C9BFA9] rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ship-city"
                        className="block text-xs font-semibold text-[#10243E] mb-1.5"
                      >
                        City
                      </label>
                      <input
                        id="ship-city"
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Visakhapatnam"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#C9BFA9] rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="ship-state"
                          className="block text-xs font-semibold text-[#10243E] mb-1.5"
                        >
                          State
                        </label>
                        <input
                          id="ship-state"
                          type="text"
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          placeholder="Andhra Pradesh"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#C9BFA9] rounded-lg"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="ship-pin"
                          className="block text-xs font-semibold text-[#10243E] mb-1.5"
                        >
                          PIN code
                        </label>
                        <input
                          id="ship-pin"
                          type="text"
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          placeholder="530048"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#C9BFA9] rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <button
                        type="submit"
                        className="min-h-[42px] px-4 py-2 bg-[#10243E] text-white text-xs font-semibold rounded-lg hover:bg-[#1B365D]"
                      >
                        Save address
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Right 5 columns: Cohesive Order Summary + Final Amount in ₹ + Payment Action */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E4DCCD] rounded-xl p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#10243E]">
              Order summary
            </h2>

            {/* Item recap */}
            <ul className="space-y-2 text-xs text-[#2C3E55] border-b border-[#EFE9DC] pb-4">
              {detailedItems.map(({ product, quantity, lineTotalInr }) => (
                <li key={product.id} className="flex items-start justify-between gap-3">
                  <span className="leading-snug">
                    {formatCleanTitle(product.title)}
                    {quantity > 1 ? ` × ${quantity}` : ''}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#10243E] shrink-0">
                    ₹{lineTotalInr.toLocaleString('en-IN')}
                  </span>
                </li>
              ))}
            </ul>

            {/* Coupon Code Input */}
            <div className="flex gap-2">
              <label htmlFor="coupon-input" className="sr-only">
                Coupon code
              </label>
              <input
                id="coupon-input"
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Have a coupon code?"
                className="min-w-0 flex-1 px-3 py-2 text-xs bg-[#FAF7F2] border border-[#C9BFA9] rounded-lg uppercase font-mono-tabular text-[#10243E]"
              />
              <button
                type="button"
                onClick={() => setAppliedCoupon(couponCode.trim().toUpperCase())}
                className="px-4 py-2 min-h-[42px] bg-[#F3EDE2] hover:bg-[#E7DEC9] text-[#10243E] text-xs font-semibold rounded-lg shrink-0 transition-colors"
              >
                Apply
              </button>
            </div>

            {/* Preferred Payment Mode Selector */}
            <div className="space-y-2 pt-3 border-t border-[#EFE9DC]">
              <span className="block text-xs font-semibold text-[#10243E]">
                Payment method (via Cashfree)
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'UPI', label: 'UPI' },
                    { id: 'CARD', label: 'Card' },
                    { id: 'NETBANKING', label: 'NetBanking' },
                  ] as const
                ).map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`min-h-[42px] py-2 px-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      paymentMethod === pm.id
                        ? 'bg-[#10243E] text-white border-[#10243E]'
                        : 'bg-[#FAF7F2] text-[#2C3E55] border-[#E4DCCD] hover:border-[#C9BFA9]'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Breakdown & Final Total */}
            <div className="space-y-2.5 text-sm pt-3 border-t border-[#EFE9DC]">
              <div className="flex justify-between text-[#52647A]">
                <span>Subtotal</span>
                <span className="font-mono-tabular">₹{subtotalInr.toLocaleString('en-IN')}</span>
              </div>
              {discountInr > 0 && (
                <div className="flex justify-between text-[#166534] font-medium">
                  <span>Coupon ({appliedCoupon})</span>
                  <span className="font-mono-tabular">-₹{discountInr.toLocaleString('en-IN')}</span>
                </div>
              )}
              {hasPhysicalItems && (
                <div className="flex justify-between text-[#52647A]">
                  <span>Shipping</span>
                  <span className="font-mono-tabular">
                    {shippingInr === 0 ? 'Free' : `₹${shippingInr}`}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-baseline text-base font-semibold text-[#10243E] pt-3 border-t border-[#E4DCCD]">
                <span>Total payable</span>
                <span className="font-mono-tabular text-2xl">
                  ₹{totalAmountInr.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={checkoutLoading}
              onClick={handlePlaceOrder}
              className="w-full min-h-[48px] py-3 px-4 bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {checkoutLoading
                  ? 'Connecting to Cashfree...'
                  : user
                  ? `Pay ₹${totalAmountInr.toLocaleString('en-IN')} with Cashfree`
                  : 'Sign in to complete payment'}
              </span>
            </button>

            <div className="flex items-start gap-2 text-xs text-[#52647A] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#0F6B6E] shrink-0 mt-0.5" />
              <span>
                Orders are verified server-side with Cashfree before unlocking course recordings or digital editions in My Learning.
              </span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
