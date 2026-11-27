import React, { useState } from 'react';
import {
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  Clock,
} from 'lucide-react';
import { BUSINESS_COMPLIANCE_INFO } from '../utils/commerceRules';

export type StaticPageType =
  | 'about'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'refund'
  | 'cancellation';

interface StaticAndGuideViewsProps {
  page: StaticPageType;
}

export const StaticAndGuideViews: React.FC<StaticAndGuideViewsProps> = ({ page }) => {
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSubmitted, setContactSubmitted] = useState(false);

  /* -------------------------------------------------------------------------- */
  /* ABOUT US                                                                   */
  /* -------------------------------------------------------------------------- */
  if (page === 'about') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-8">
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-10 space-y-6">
          <div className="border-b border-[#E4DCCD] pb-5">
            <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
              About {BUSINESS_COMPLIANCE_INFO.tradeName}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E] mt-1.5 leading-tight">
              Recorded technology courses and educational publications
            </h1>
          </div>

          <p className="text-sm sm:text-base text-[#2C3E55] leading-relaxed">
            <strong className="text-[#10243E]">{BUSINESS_COMPLIANCE_INFO.tradeName}</strong> is an
            independent Indian educational publisher and online technology academy offering
            structured, self-paced software engineering and AI courses alongside technical and
            educational editions.
          </p>

          <p className="text-sm text-[#2C3E55] leading-relaxed">
            Our recorded courses cover Python, Django, React, SQL, Cloud Architecture, AWS DevOps,
            Generative AI, and Agentic AI. Each programme pairs structured module recordings with
            downloadable code notes and lesson summaries accessible directly inside the student
            learning area.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-[#FAF7F2] border border-[#E4DCCD] rounded-lg space-y-2">
              <span className="font-mono-tabular text-xs font-semibold text-[#0F6B6E]">01</span>
              <h2 className="font-display text-base font-semibold text-[#10243E]">
                Recorded Courses
              </h2>
              <p className="text-xs text-[#2C3E55] leading-relaxed">
                Self-paced video lessons in English and Telugu with structured modules, free preview
                lessons, and code notes.
              </p>
            </div>

            <div className="p-4 bg-[#FAF7F2] border border-[#E4DCCD] rounded-lg space-y-2">
              <span className="font-mono-tabular text-xs font-semibold text-[#0F6B6E]">02</span>
              <h2 className="font-display text-base font-semibold text-[#10243E]">
                Engineering &amp; AI Tracks
              </h2>
              <p className="text-xs text-[#2C3E55] leading-relaxed">
                Focused syllabi covering Python systems, Django, React with TypeScript, AWS DevOps,
                Generative AI, and Agentic AI.
              </p>
            </div>

            <div className="p-4 bg-[#FAF7F2] border border-[#E4DCCD] rounded-lg space-y-2">
              <span className="font-mono-tabular text-xs font-semibold text-[#0F6B6E]">03</span>
              <h2 className="font-display text-base font-semibold text-[#10243E]">
                Student Learning Area
              </h2>
              <p className="text-xs text-[#2C3E55] leading-relaxed">
                Access enrolled recordings, order records, and lesson notes from a single account
                after payment confirmation.
              </p>
            </div>
          </div>

          <div className="p-5 bg-[#F3EDE2] border border-[#E4DCCD] rounded-lg space-y-1.5">
            <h2 className="text-sm font-semibold text-[#10243E]">
              Transparent pricing in Indian Rupees
            </h2>
            <p className="text-xs sm:text-sm text-[#2C3E55] leading-relaxed">
              All courses and editions are listed in Indian Rupees (INR - ₹) with one-time
              enrollment and no recurring subscription charges.
            </p>
          </div>

          <div className="border-t border-[#E4DCCD] pt-6">
            <h2 className="text-xs font-mono-tabular uppercase tracking-wider text-[#52647A] font-semibold mb-3">
              Official Business &amp; Legal Disclosure
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#2C3E55]">
              <div className="p-3.5 bg-[#FAF7F2] border border-[#E4DCCD] rounded-md space-y-1">
                <span className="text-[#52647A] block">Trade Name / Brand</span>
                <span className="font-semibold text-[#10243E]">
                  {BUSINESS_COMPLIANCE_INFO.tradeName}
                </span>
              </div>
              <div className="p-3.5 bg-[#FAF7F2] border border-[#E4DCCD] rounded-md space-y-1">
                <span className="text-[#52647A] block">Legal Name / Proprietor</span>
                <span className="font-semibold text-[#10243E]">
                  {BUSINESS_COMPLIANCE_INFO.legalName}
                </span>
              </div>
              <div className="p-3.5 bg-[#FAF7F2] border border-[#E4DCCD] rounded-md space-y-1 sm:col-span-2">
                <span className="text-[#52647A] block">Registered Office Address</span>
                <span className="font-semibold text-[#10243E] leading-relaxed">
                  {BUSINESS_COMPLIANCE_INFO.registeredAddress}
                </span>
              </div>
              <div className="p-3.5 bg-[#FAF7F2] border border-[#E4DCCD] rounded-md space-y-1">
                <span className="text-[#52647A] block">Support Desk</span>
                <span className="font-semibold text-[#10243E] break-all">
                  {BUSINESS_COMPLIANCE_INFO.supportEmail}
                </span>
              </div>
              <div className="p-3.5 bg-[#FAF7F2] border border-[#E4DCCD] rounded-md space-y-1">
                <span className="text-[#52647A] block">Helpline Hours</span>
                <span className="font-semibold text-[#10243E]">
                  {BUSINESS_COMPLIANCE_INFO.workingHours}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* CONTACT US                                                                 */
  /* -------------------------------------------------------------------------- */
  if (page === 'contact') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 bg-[#10243E] text-white rounded-lg p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs font-mono-tabular text-[#8ED3D5] font-semibold tracking-wider uppercase">
                Student &amp; Order Support
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1.5">
                Contact Us
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-2">
                Reach out to our support desk for course syllabus questions, enrollment assistance,
                or order status queries.
              </p>
            </div>

            <div className="p-4 bg-white/5 border border-white/15 rounded-md space-y-1.5 text-xs">
              <p className="text-[#8ED3D5] font-semibold uppercase tracking-wider text-[11px]">
                Operating Entity
              </p>
              <p className="font-semibold text-white text-sm">
                {BUSINESS_COMPLIANCE_INFO.tradeName}
              </p>
              <p className="text-slate-300">
                <strong className="text-white">Legal Name:</strong>{' '}
                {BUSINESS_COMPLIANCE_INFO.legalName}
              </p>
            </div>

            <div className="space-y-4 text-xs text-slate-200">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#8ED3D5] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block text-white">Registered Address</strong>
                  <span className="text-slate-300 leading-relaxed block mt-0.5">
                    {BUSINESS_COMPLIANCE_INFO.registeredAddress}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#8ED3D5] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block text-white">Email</strong>
                  <a
                    href={`mailto:${BUSINESS_COMPLIANCE_INFO.supportEmail}`}
                    className="text-[#8ED3D5] hover:underline block mt-0.5 break-all"
                  >
                    {BUSINESS_COMPLIANCE_INFO.supportEmail}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#8ED3D5] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block text-white">Telephone / Helpline</strong>
                  <span className="text-slate-300 block mt-0.5">
                    {BUSINESS_COMPLIANCE_INFO.supportPhone}
                  </span>
                  <span className="text-slate-400 text-[11px] block">
                    {BUSINESS_COMPLIANCE_INFO.workingHours}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[#8ED3D5] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block text-white">Response Time</strong>
                  <span className="text-slate-300 block mt-0.5">
                    Support queries are answered within 24 business hours.
                  </span>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) return;
              setContactSubmitted(true);
            }}
            className="md:col-span-7 bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-8 space-y-4"
          >
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#10243E]">
                Send an inquiry
              </h2>
              <p className="text-xs sm:text-sm text-[#52647A] mt-1">
                Include your Order ID if your question is about an existing purchase.
              </p>
            </div>

            {contactSubmitted && (
              <div
                role="status"
                className="p-4 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-xs sm:text-sm text-[#166534] flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block font-semibold">Thank you, {contactName}.</strong>
                  <span>
                    Your message has been recorded for our support desk. We will reply to{' '}
                    <strong>{contactEmail}</strong>.
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Full name *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Your full name"
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Email address *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="contact-phone"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Phone number
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="block text-xs font-semibold text-[#10243E] mb-1.5"
                >
                  Order ID or subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  placeholder="e.g. Order #ORD_12345 or syllabus query"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-msg"
                className="block text-xs font-semibold text-[#10243E] mb-1.5"
              >
                Message *
              </label>
              <textarea
                id="contact-msg"
                rows={4}
                value={contactMessage}
                onChange={(e) => setContactMessage(e.target.value)}
                placeholder="Describe your question or enrollment request..."
                required
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#C9BFA9] rounded-md text-[#10243E]"
              />
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-2.5 min-h-[44px] bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold rounded-md transition-colors"
            >
              Submit inquiry
            </button>
          </form>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* TERMS & CONDITIONS                                                         */
  /* -------------------------------------------------------------------------- */
  if (page === 'terms') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-10 space-y-6 text-sm text-[#2C3E55] leading-relaxed">
          <div className="border-b border-[#E4DCCD] pb-5">
            <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
              Legal Terms &amp; User Agreement
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E] mt-1.5">
              Terms and Conditions of Use
            </h1>
            <p className="text-xs text-[#52647A] mt-1">Last Updated: October 2026</p>
          </div>

          <div className="p-4 bg-[#F3EDE2] border border-[#E4DCCD] rounded-md space-y-1.5 text-xs text-[#10243E]">
            <p className="font-semibold text-sm">{BUSINESS_COMPLIANCE_INFO.operatedByStatement}</p>
            <p className="text-[#2C3E55] leading-relaxed">
              Trade Name: <strong>{BUSINESS_COMPLIANCE_INFO.tradeName}</strong> · Legal Name:{' '}
              <strong>{BUSINESS_COMPLIANCE_INFO.legalName}</strong> · Registered Address:{' '}
              <strong>{BUSINESS_COMPLIANCE_INFO.registeredAddress}</strong>.
            </p>
          </div>

          <div className="space-y-5 pt-1">
            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                1. Acceptance of Agreement
              </h2>
              <p>
                By visiting, accessing, or enrolling on this website, you agree to be bound by these
                Terms and Conditions, our Privacy Policy, Refund Policy, and Cancellation Policy. If
                you do not agree with any part of these terms, you must refrain from using our
                website and services.
              </p>
            </div>

            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                2. Online Course Access &amp; License
              </h2>
              <p>
                {BUSINESS_COMPLIANCE_INFO.tradeName} provides online recorded technology courses,
                accompanying lesson notes, and educational books. Every enrolled course grants the
                registered student a personal, non-exclusive, non-transferable license for
                individual educational use. Account sharing, commercial resale, or public
                broadcasting of our video lessons is strictly prohibited.
              </p>
            </div>

            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                3. User Accounts and Security
              </h2>
              <p>
                To access enrolled courses and dashboard tools, users must sign in to their student
                account. You are responsible for maintaining the confidentiality of your login
                credentials and for all activities that occur under your account.
              </p>
            </div>

            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                4. Pricing &amp; Currency
              </h2>
              <p>
                All course fees and book prices on this website are listed in{' '}
                <strong>Indian Rupees (INR - ₹)</strong> and are inclusive of applicable taxes
                unless explicitly indicated otherwise. Access to enrolled online courses is
                delivered digitally upon verified payment confirmation.
              </p>
            </div>

            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                5. Intellectual Property Rights
              </h2>
              <p>
                All course curriculum, recorded video lessons, architecture diagrams, lesson notes,
                software source code, books, and website branding are the exclusive intellectual
                property of <strong>{BUSINESS_COMPLIANCE_INFO.legalName}</strong> and{' '}
                <strong>{BUSINESS_COMPLIANCE_INFO.tradeName}</strong>, protected under the Copyright
                Act, 1957 of India.
              </p>
            </div>

            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                6. Governing Law &amp; Jurisdiction
              </h2>
              <p>
                These Terms and Conditions shall be governed by and construed in accordance with the
                laws of India. Any dispute, controversy, or claim arising out of or relating to
                these terms shall be subject to the exclusive jurisdiction of the competent courts
                in <strong>Visakhapatnam, Andhra Pradesh, India</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* PRIVACY POLICY                                                             */
  /* -------------------------------------------------------------------------- */
  if (page === 'privacy') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-10 space-y-6 text-sm text-[#2C3E55] leading-relaxed">
          <div className="border-b border-[#E4DCCD] pb-5">
            <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
              Data Security &amp; Privacy
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E] mt-1.5">
              Privacy Policy
            </h1>
            <p className="text-xs text-[#52647A] mt-1">
              Compliant with Information Technology Act, 2000 · Last Updated: October 2026
            </p>
          </div>

          <div className="p-4 bg-[#FAF7F2] border border-[#E4DCCD] rounded-md space-y-1 text-xs">
            <p className="font-semibold text-[#10243E]">
              {BUSINESS_COMPLIANCE_INFO.operatedByStatement}
            </p>
            <p className="text-[#52647A]">
              We respect your privacy and are committed to protecting your personal information.
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                1. Information We Collect
              </h2>
              <p>When you register or enroll on our platform, we collect:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1.5 text-sm text-[#2C3E55]">
                <li>
                  <strong className="text-[#10243E]">Personal Identity Details:</strong> Full Name,
                  Email Address, and Phone Number.
                </li>
                <li>
                  <strong className="text-[#10243E]">Enrollment &amp; Learning Progress:</strong>{' '}
                  Enrolled course IDs, verified order references, and lesson completion progress.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                2. How We Use Your Information
              </h2>
              <ul className="list-disc pl-5 mt-2 space-y-1.5 text-sm text-[#2C3E55]">
                <li>
                  To grant digital access to enrolled online video courses inside your My Learning
                  area.
                </li>
                <li>To save your module completion status and deliver syllabus updates.</li>
                <li>To provide dedicated student enrollment and technical support.</li>
              </ul>
            </div>

            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                3. User Rights &amp; Data Deletion
              </h2>
              <p>
                Under applicable Indian data protection guidelines, you have the right to request
                access to your personal data, correct any inaccuracies, or request the deletion of
                your account. To request data deletion, contact our privacy desk at{' '}
                <a
                  href={`mailto:${BUSINESS_COMPLIANCE_INFO.supportEmail}`}
                  className="text-[#0F6B6E] font-semibold underline"
                >
                  {BUSINESS_COMPLIANCE_INFO.supportEmail}
                </a>
                .
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* RETURN & REFUND POLICY                                                     */
  /* -------------------------------------------------------------------------- */
  if (page === 'refund') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-10 space-y-6 text-sm text-[#2C3E55] leading-relaxed">
          <div className="border-b border-[#E4DCCD] pb-5">
            <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
              Enrollment Policy
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E] mt-1.5">
              Refund Policy
            </h1>
            <p className="text-xs text-[#52647A] mt-1">
              Official refund window, eligibility, and settlement guidelines for{' '}
              {BUSINESS_COMPLIANCE_INFO.tradeName}.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#FAF7F2] border border-[#E4DCCD] rounded-lg text-xs">
            <div className="p-3 bg-white border border-[#E4DCCD] rounded-md space-y-1">
              <span className="text-[#52647A] font-medium block">Refund window</span>
              <span className="font-semibold text-[#10243E] text-sm block">7 Calendar Days</span>
              <span className="text-[11px] text-[#52647A]">From date of enrollment</span>
            </div>
            <div className="p-3 bg-white border border-[#E4DCCD] rounded-md space-y-1">
              <span className="text-[#52647A] font-medium block">Refund mode</span>
              <span className="font-semibold text-[#10243E] text-sm block">
                Original Source Account
              </span>
              <span className="text-[11px] text-[#52647A]">Bank / UPI / Card</span>
            </div>
            <div className="p-3 bg-white border border-[#E4DCCD] rounded-md space-y-1">
              <span className="text-[#52647A] font-medium block">Settlement duration</span>
              <span className="font-semibold text-[#10243E] text-sm block">
                5 to 7 Working Days
              </span>
              <span className="text-[11px] text-[#52647A]">Credited to customer bank account</span>
            </div>
          </div>

          <div className="space-y-5 pt-1">
            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                1. Online Recorded Courses Refund Eligibility
              </h2>
              <p>
                <strong>Duration:</strong> Online course refund requests must be submitted within{' '}
                <strong>{BUSINESS_COMPLIANCE_INFO.returnDurationDays} days of enrollment</strong>,
                provided less than 20% of the total course video curriculum has been viewed.
              </p>
            </div>

            <div>
              <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
                2. How to Request a Refund
              </h2>
              <p>
                Send an email to{' '}
                <a
                  href={`mailto:${BUSINESS_COMPLIANCE_INFO.supportEmail}`}
                  className="text-[#0F6B6E] font-semibold underline"
                >
                  {BUSINESS_COMPLIANCE_INFO.supportEmail}
                </a>{' '}
                with the subject line <strong>“Refund Request - [Your Order ID]”</strong>. Our
                support desk will review and confirm your refund status within 24 business hours.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* CANCELLATION POLICY                                                        */
  /* -------------------------------------------------------------------------- */
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="bg-white border border-[#E4DCCD] rounded-lg p-6 sm:p-10 space-y-6 text-sm text-[#2C3E55] leading-relaxed">
        <div className="border-b border-[#E4DCCD] pb-5">
          <p className="text-xs font-mono-tabular uppercase tracking-wider text-[#0F6B6E] font-semibold">
            Enrollment Policy
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#10243E] mt-1.5">
            Cancellation Policy
          </h1>
          <p className="text-xs text-[#52647A] mt-1">
            Clear timelines, duration, and cancellation procedure for{' '}
            {BUSINESS_COMPLIANCE_INFO.tradeName}.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#FAF7F2] border border-[#E4DCCD] rounded-lg text-xs">
          <div className="p-3 bg-white border border-[#E4DCCD] rounded-md space-y-1">
            <span className="text-[#52647A] font-medium block">Cancellation window</span>
            <span className="font-semibold text-[#10243E] text-sm block">Within 24 Hours</span>
            <span className="text-[11px] text-[#52647A]">Before streaming paid lessons</span>
          </div>
          <div className="p-3 bg-white border border-[#E4DCCD] rounded-md space-y-1">
            <span className="text-[#52647A] font-medium block">Cancellation fee</span>
            <span className="font-semibold text-[#166534] text-sm block">₹0 (No charges)</span>
            <span className="text-[11px] text-[#52647A]">
              Full refund on eligible enrollments
            </span>
          </div>
          <div className="p-3 bg-white border border-[#E4DCCD] rounded-md space-y-1">
            <span className="text-[#52647A] font-medium block">Refund settlement</span>
            <span className="font-semibold text-[#10243E] text-sm block">
              5 to 7 Business Days
            </span>
            <span className="text-[11px] text-[#52647A]">Credited to original source</span>
          </div>
        </div>

        <div className="space-y-5 pt-1">
          <div>
            <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
              1. Online Course Enrollment Cancellation
            </h2>
            <p>
              Online course enrollments can be cancelled within{' '}
              <strong>{BUSINESS_COMPLIANCE_INFO.cancellationDurationHours} hours of purchase</strong>
              , provided zero paid video lessons have been streamed or downloaded.
            </p>
          </div>

          <div>
            <h2 className="font-display text-base font-semibold text-[#10243E] mb-1">
              2. How to Submit a Cancellation Request
            </h2>
            <p>
              Email{' '}
              <a
                href={`mailto:${BUSINESS_COMPLIANCE_INFO.supportEmail}`}
                className="text-[#0F6B6E] font-semibold underline"
              >
                {BUSINESS_COMPLIANCE_INFO.supportEmail}
              </a>{' '}
              with the subject <strong>“Order Cancellation - [Your Order ID]”</strong> or call{' '}
              <strong>{BUSINESS_COMPLIANCE_INFO.supportPhone}</strong>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
