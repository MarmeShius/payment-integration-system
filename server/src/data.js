export const courses = [
  {
    id: "course-react-fundamentals",
    title: "React Fundamentals",
    description: "Build a strong front-end foundation with components, hooks, and routing.",
    price: 49,
    premium: false
  },
  {
    id: "course-node-api-masterclass",
    title: "Node API Masterclass",
    description: "Design scalable Express APIs with auth, validation, and deployment patterns.",
    price: 79,
    premium: true
  },
  {
    id: "course-lms-growth-playbook",
    title: "LMS Growth Playbook",
    description: "Launch and monetize premium learning programs with analytics and retention loops.",
    price: 99,
    premium: true
  }
];

export const users = [
  {
    id: "user-demo",
    email: "student@example.com",
    purchasedCourseIds: ["course-react-fundamentals"]
  }
];

export function findCourse(courseId) {
  return courses.find((course) => course.id === courseId);
}

export function findUser(userId) {
  return users.find((user) => user.id === userId);
}

export function grantCourseAccess(userId, courseId) {
  const user = findUser(userId);

  if (!user) {
    return null;
  }

  if (!user.purchasedCourseIds.includes(courseId)) {
    user.purchasedCourseIds.push(courseId);
  }

  return user;
}
