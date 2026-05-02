import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { capturePayPalOrder, createPayPalOrder } from "./paypal.js";
import { createStripeCheckoutSession, verifyStripeCheckoutSession } from "./stripe.js";
import { courses, findCourse, findUser, grantCourseAccess } from "./data.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 4000;
const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

app.use(
  cors({
    origin: clientUrl
  })
);
app.use(express.json());

function getUser(req, res) {
  const userId = req.header("x-user-id") || req.body.userId || req.query.userId || "user-demo";
  const user = findUser(userId);

  if (!user) {
    res.status(404).json({ message: "User not found." });
    return null;
  }

  return user;
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/courses", (req, res) => {
  const user = getUser(req, res);

  if (!user) {
    return;
  }

  const payload = courses.map((course) => ({
    ...course,
    hasAccess: !course.premium || user.purchasedCourseIds.includes(course.id)
  }));

  res.json({
    user: {
      id: user.id,
      email: user.email,
      purchasedCourseIds: user.purchasedCourseIds
    },
    courses: payload
  });
});

app.post("/api/payments/paypal/order", async (req, res) => {
  try {
    const user = getUser(req, res);

    if (!user) {
      return;
    }

    const course = findCourse(req.body.courseId);

    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const order = await createPayPalOrder({ course, user });
    res.status(201).json({ id: order.id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post("/api/payments/paypal/capture", async (req, res) => {
  try {
    const user = getUser(req, res);

    if (!user) {
      return;
    }

    const course = findCourse(req.body.courseId);

    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const capture = await capturePayPalOrder(req.body.orderId);
    grantCourseAccess(user.id, course.id);

    res.json({
      message: "Payment captured successfully.",
      captureId: capture.purchase_units?.[0]?.payments?.captures?.[0]?.id,
      user
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post("/api/payments/stripe/checkout-session", async (req, res) => {
  try {
    const user = getUser(req, res);

    if (!user) {
      return;
    }

    const course = findCourse(req.body.courseId);

    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const session = await createStripeCheckoutSession({ course, user });

    res.status(201).json({
      id: session.id,
      url: session.url
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post("/api/payments/stripe/confirm", async (req, res) => {
  try {
    const user = getUser(req, res);

    if (!user) {
      return;
    }

    const { sessionId, courseId } = req.body;
    const course = findCourse(courseId);

    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    const session = await verifyStripeCheckoutSession(sessionId);

    if (session.payment_status !== "paid") {
      return res.status(400).json({ message: "Stripe payment is not completed yet." });
    }

    if (session.metadata?.userId !== user.id || session.metadata?.courseId !== course.id) {
      return res.status(400).json({ message: "Stripe session does not match this purchase." });
    }

    const updatedUser = grantCourseAccess(user.id, course.id);

    res.json({
      message: "Stripe payment verified. Premium access granted.",
      user: updatedUser
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get("/api/access/:courseId", (req, res) => {
  const user = getUser(req, res);

  if (!user) {
    return;
  }

  const course = findCourse(req.params.courseId);

  if (!course) {
    return res.status(404).json({ message: "Course not found." });
  }

  res.json({
    courseId: course.id,
    premium: course.premium,
    hasAccess: !course.premium || user.purchasedCourseIds.includes(course.id)
  });
});

app.get("/", (_req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Payments API Server</title>
      </head>
      <body>
        <h1>Payments API Server</h1>
        <p>The server is running on port ${port}.</p>
        <p>Use the API routes under <code>/api/</code>.</p>
      </body>
    </html>
  `);
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
