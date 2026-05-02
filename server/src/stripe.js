import Stripe from "stripe";

const apiVersion = "2026-02-25.clover";

export function getStripeClient() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("Stripe secret key is not configured.");
  }

  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion
  });
}

export async function createStripeCheckoutSession({ course, user }) {
  const stripe = getStripeClient();
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const currency = process.env.STRIPE_PRICE_CURRENCY || "usd";

  return stripe.checkout.sessions.create({
    mode: "payment",
    success_url: `${clientUrl}/checkout/success?courseId=${course.id}&session_id={CHECKOUT_SESSION_ID}&provider=stripe`,
    cancel_url: `${clientUrl}/checkout/cancel?courseId=${course.id}&provider=stripe`,
    customer_email: user.email,
    metadata: {
      userId: user.id,
      courseId: course.id
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency,
          unit_amount: Math.round(course.price * 100),
          product_data: {
            name: course.title,
            description: `${course.title} premium LMS access`
          }
        }
      }
    ]
  });
}

export async function verifyStripeCheckoutSession(sessionId) {
  const stripe = getStripeClient();
  return stripe.checkout.sessions.retrieve(sessionId);
}
