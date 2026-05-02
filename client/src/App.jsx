import { useEffect, useState } from "react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { loadStripe } from "@stripe/stripe-js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID || "";
const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || "";
const USER_ID = "user-demo";

const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

function currency(amount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(amount);
}

function BrandBanner() {
  return (
    <section className="brand-banner">
      <div className="brand-logo-card">
        <div className="brand-logo-mark">I</div>
        <div>
          <p className="eyebrow">internify.pk</p>
          <h2>Internify portfolio & course checkout theme</h2>
        </div>
      </div>

      <div className="brand-summary">
        <p>
          This app is the latest portfolio project for Internify.pk. My first internship project was an Internship Management System, and now I am building a full course checkout experience with PayPal and Stripe.
        </p>
        <div className="brand-pill-list">
          <span className="brand-pill">6 internship projects</span>
          <span className="brand-pill">Project 1: Internship Management System</span>
          <span className="brand-pill">Current: Premium course checkout</span>
        </div>
      </div>
    </section>
  );
}

function CheckoutPanel({ course, refreshCourses }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function startStripeCheckout() {
    if (!stripePromise) {
      setStatus("Add a Stripe publishable key to enable Stripe checkout.");
      return;
    }

    setBusy(true);
    setStatus("");

    try {
      const response = await fetch(`${API_URL}/payments/stripe/checkout-session`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-id": USER_ID
        },
        body: JSON.stringify({
          userId: USER_ID,
          courseId: course.id
        })
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "Stripe checkout failed.");
      }

      const stripe = await stripePromise;

      if (payload.url) {
        window.location.href = payload.url;
        return;
      }

      await stripe.redirectToCheckout({ sessionId: payload.id });
    } catch (error) {
      setStatus(error.message);
      setBusy(false);
    }
  }

  return (
    <section className="checkout-panel">
      <div>
        <p className="eyebrow">Premium checkout</p>
        <h3>{course.title}</h3>
        <p className="muted">Unlock this premium program with PayPal or Stripe.</p>
      </div>

      <div className="checkout-price">{currency(course.price)}</div>

      <div className="provider-grid">
        <div className="provider-card">
          <h4>PayPal</h4>
          {PAYPAL_CLIENT_ID ? (
            <PayPalButtons
              style={{ layout: "vertical", shape: "pill", label: "pay" }}
              createOrder={async () => {
                const response = await fetch(`${API_URL}/payments/paypal/order`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "x-user-id": USER_ID
                  },
                  body: JSON.stringify({
                    userId: USER_ID,
                    courseId: course.id
                  })
                });
                const payload = await response.json();

                if (!response.ok) {
                  throw new Error(payload.message || "Unable to create PayPal order.");
                }

                return payload.id;
              }}
              onApprove={async (data) => {
                setStatus("Capturing PayPal payment...");
                const response = await fetch(`${API_URL}/payments/paypal/capture`, {
                  method: "POST",
                  headers: {
                    "Content-Type": "application/json",
                    "x-user-id": USER_ID
                  },
                  body: JSON.stringify({
                    userId: USER_ID,
                    courseId: course.id,
                    orderId: data.orderID
                  })
                });
                const payload = await response.json();

                if (!response.ok) {
                  throw new Error(payload.message || "PayPal capture failed.");
                }

                setStatus("Payment complete. Premium access granted.");
                await refreshCourses();
              }}
              onError={(error) => {
                setStatus(error.message || "PayPal checkout failed.");
              }}
            />
          ) : (
            <p className="muted">Add a PayPal client ID to enable this option.</p>
          )}
        </div>

        <div className="provider-card">
          <h4>Stripe</h4>
          <button className="primary-button" type="button" disabled={busy} onClick={startStripeCheckout}>
            {busy ? "Preparing checkout..." : "Pay with Stripe"}
          </button>
          <p className="muted">Uses Stripe Checkout for secure hosted payment collection.</p>
        </div>
      </div>

      {status ? <p className="status-text">{status}</p> : null}
    </section>
  );
}

function CourseCard({ course, onSelect, isSelected }) {
  return (
    <article
      className={`course-card ${course.hasAccess ? "is-unlocked" : ""} ${isSelected ? "is-selected" : ""}`}
      onClick={() => onSelect(course.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(course.id);
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="course-header">
        <span className={`pill ${course.premium ? "premium" : "free"}`}>
          {course.premium ? "Premium" : "Included"}
        </span>
        <span className="price-tag">{currency(course.price)}</span>
      </div>

      <h3>{course.title}</h3>
      <p>{course.description}</p>

      <div className="course-footer">
        <span className={course.hasAccess ? "access ok" : "access locked"}>
          {course.hasAccess ? "Access available" : "Locked until purchase"}
        </span>
        {!course.hasAccess ? (
          <button
            className="ghost-button"
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onSelect(course.id);
            }}
          >
            Unlock course
          </button>
        ) : null}
      </div>
    </article>
  );
}

function CheckoutStatus({ variant, course, refreshCourses }) {
  const [status, setStatus] = useState(
    variant === "cancel" ? "Stripe checkout was cancelled. You can try again any time." : "Verifying Stripe payment..."
  );

  useEffect(() => {
    if (variant !== "success" || !course?.id) {
      return;
    }

    const sessionId = new URLSearchParams(window.location.search).get("session_id");

    if (!sessionId) {
      setStatus("Missing Stripe session details.");
      return;
    }

    async function verifyPayment() {
      try {
        const response = await fetch(`${API_URL}/payments/stripe/confirm`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-user-id": USER_ID
          },
          body: JSON.stringify({
            userId: USER_ID,
            courseId: course.id,
            sessionId
          })
        });
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload.message || "Unable to confirm Stripe payment.");
        }

        setStatus(payload.message);
        await refreshCourses();
      } catch (error) {
        setStatus(error.message);
      }
    }

    verifyPayment();
  }, [course?.id, refreshCourses, variant]);

  return (
    <section className="checkout-panel">
      <p className="eyebrow">Stripe checkout</p>
      <h3>{variant === "success" ? "Payment result" : "Checkout cancelled"}</h3>
      <p className="muted">
        {course ? `${course.title} will unlock after payment verification.` : "Return to the catalog to continue."}
      </p>
      <p className="status-text">{status}</p>
      <button className="ghost-button" type="button" onClick={() => window.location.assign("/")}>
        Back to catalog
      </button>
    </section>
  );
}

export default function App() {
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [error, setError] = useState("");

  async function loadCourses() {
    setError("");

    try {
      const response = await fetch(`${API_URL}/courses?userId=${USER_ID}`, {
        headers: {
          "x-user-id": USER_ID
        }
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.message || "Unable to load courses.");
      }

      setCourses(payload.courses);

      if (!selectedCourseId) {
        const firstLockedCourse = payload.courses.find((course) => course.premium && !course.hasAccess);
        setSelectedCourseId(firstLockedCourse?.id || payload.courses[0]?.id || "");
      }
    } catch (loadError) {
      setError(loadError.message);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  const selectedCourse = courses.find((course) => course.id === selectedCourseId) || null;
  const pathname = window.location.pathname;
  const routeCourseId = new URLSearchParams(window.location.search).get("courseId");
  const routeCourse = courses.find((course) => course.id === routeCourseId) || null;

  const paypalOptions = {
    clientId: PAYPAL_CLIENT_ID,
    currency: "USD",
    intent: "capture"
  };

  const content = (
    <main className="app-shell">
      <BrandBanner />

      <section className="hero-panel">
        <p className="eyebrow">Internify.pk course project</p>
        <h1>Build a polished internship portfolio experience.</h1>
        <p className="hero-copy">
          This starter connects a React checkout to a Node/Express backend, then unlocks premium
          courses after successful payment. It is styled to match Internify.pk and the internship project theme.
        </p>
      </section>

      {error ? <p className="error-banner">{error}</p> : null}

      {pathname === "/checkout/success" ? (
        <CheckoutStatus variant="success" course={routeCourse} refreshCourses={loadCourses} />
      ) : pathname === "/checkout/cancel" ? (
        <CheckoutStatus variant="cancel" course={routeCourse} refreshCourses={loadCourses} />
      ) : (
        <section className="grid-layout">
          <div className="catalog-panel">
            <div className="panel-heading">
              <h2>Course catalog</h2>
              <p>Free courses stay open. Premium programs require payment before access is granted.</p>
            </div>

            <div className="course-list">
              {courses.map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  isSelected={course.id === selectedCourseId}
                  onSelect={setSelectedCourseId}
                />
              ))}
            </div>
          </div>

          {selectedCourse ? (
            <CheckoutPanel course={selectedCourse} refreshCourses={loadCourses} />
          ) : (
            <section className="checkout-panel empty-state">
              <h3>No course selected</h3>
              <p>Select a premium course to open the checkout flow.</p>
            </section>
          )}
        </section>
      )}
    </main>
  );

  return PAYPAL_CLIENT_ID ? <PayPalScriptProvider options={paypalOptions}>{content}</PayPalScriptProvider> : content;
}
