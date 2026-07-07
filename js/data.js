/* Life OS — static seed data derived from the 12-week plan */
const DATA = {};

DATA.cycleWeeks = 12;

/* ---------- Today: daily non-negotiables (trimmed core set) ---------- */
DATA.dailyChecklist = [
  { id: "focus_am", label: "No phone · first 45 min", meta: "focus", priority: 1, color: "#93c5fd" },
  { id: "meditate", label: "10 min meditation", meta: "mind", priority: 2, color: "#c4b5fd" },
  { id: "journal", label: "5 min journal", meta: "mind", priority: 2, color: "#a5b4fc" },
  { id: "dsa", label: "60–90 min DSA / code", meta: "cse", priority: 1, color: "#6ee7b7" },
  { id: "steps", label: "8,000+ steps", meta: "fitness", priority: 3, color: "#fcd34d" },
  { id: "protein", label: "Hit protein target", meta: "fitness", priority: 2, color: "#fca5a5" },
  { id: "flute", label: "20 min flute", meta: "hobby", priority: 3, color: "#f9a8d4" },
  { id: "sleep", label: "Phone away · sleep on time", meta: "recovery", priority: 1, color: "#67e8f9" },
];

DATA.tileColors = ["#6ee7b7", "#93c5fd", "#c4b5fd", "#fcd34d", "#fca5a5", "#f9a8d4", "#67e8f9", "#a3e635"];
DATA.docCategories = ["ID & legal", "Finance", "Health", "Warranty", "Academic", "Travel", "Other"];
DATA.kanbanCols = [
  { id: "todo", label: "To do", wip: null },
  { id: "doing", label: "Doing", wip: 3 },
  { id: "done", label: "Done", wip: null },
];

DATA.pageTemplates = DATA.pageTemplates || [
  { id: "kanban", name: "Kanban board", desc: "Drag cards across columns.", icon: "kanban" },
  { id: "crm", name: "People CRM", desc: "Contacts and follow-ups.", icon: "people" },
  { id: "pipeline", name: "Job pipeline", desc: "Application stages.", icon: "pipeline" },
  { id: "notes", name: "Notes doc", desc: "Freeform notes.", icon: "pages" },
];

/* ---------- Daily schedule template ---------- */
DATA.dailySchedule = [
  { block: "Morning", items: ["Wake, water, no phone", "10 min meditation", "20-30 min college review or DSA warmup"] },
  { block: "College day", items: ["Classes and assignments", "Capture tasks as they appear"] },
  { block: "Evening deep work", items: ["60-90 min DSA / programming", "45-60 min project or college work"] },
  { block: "Fitness", items: ["60 min workout on training days", "Steps + mobility daily"] },
  { block: "Night", items: ["20 min flute", "10 min journal / dashboard", "Phone away before sleep"] },
];

/* ---------- Weekly schedule template ---------- */
DATA.weeklySchedule = [
  { day: "Mon", items: ["Upper body", "DSA: arrays / hashmaps", "College review"] },
  { day: "Tue", items: ["Flute + project work", "DSA: recursion / backtracking"] },
  { day: "Wed", items: ["Lower body", "DSA: binary search / stacks / queues"] },
  { day: "Thu", items: ["Project work", "DSA: trees / graphs"] },
  { day: "Fri", items: ["Pull / posture / core", "DP basics", "Relationship time"] },
  { day: "Sat", items: ["Full body conditioning", "Contest / timed set", "Flute recording"] },
  { day: "Sun", items: ["Weekly review", "Opportunity hunt", "Meal prep", "Grooming reset"] },
];

/* ---------- Fitness: 4-day split ---------- */
DATA.workouts = [
  {
    id: "upper", name: "Upper Body Strength", day: "Day 1",
    exercises: [
      { name: "Barbell / DB Bench Press", sets: "4 x 6-8" },
      { name: "Overhead Press", sets: "3 x 8-10" },
      { name: "Bent-over Row", sets: "4 x 8-10" },
      { name: "Lat Pulldown / Pull-ups", sets: "3 x 8-12" },
      { name: "Dumbbell Curl", sets: "3 x 10-12" },
      { name: "Triceps Pushdown", sets: "3 x 10-12" },
    ],
  },
  {
    id: "lower", name: "Lower Body Strength", day: "Day 2",
    exercises: [
      { name: "Back Squat", sets: "4 x 6-8" },
      { name: "Romanian Deadlift", sets: "3 x 8-10" },
      { name: "Walking Lunges", sets: "3 x 12/leg" },
      { name: "Leg Press", sets: "3 x 10-12" },
      { name: "Standing Calf Raise", sets: "4 x 12-15" },
      { name: "Hanging Leg Raise", sets: "3 x 12-15" },
    ],
  },
  {
    id: "pull", name: "Pull / Posture / Core", day: "Day 3",
    exercises: [
      { name: "Deadlift", sets: "4 x 5" },
      { name: "Pull-ups", sets: "4 x AMRAP" },
      { name: "Face Pulls", sets: "3 x 15" },
      { name: "Seated Row", sets: "3 x 10-12" },
      { name: "Rear Delt Fly", sets: "3 x 15" },
      { name: "Plank + Side Plank", sets: "3 x 45s" },
    ],
  },
  {
    id: "conditioning", name: "Full Body Conditioning", day: "Day 4",
    exercises: [
      { name: "Goblet Squat", sets: "3 x 15" },
      { name: "Push-ups", sets: "3 x AMRAP" },
      { name: "Kettlebell Swing", sets: "4 x 20" },
      { name: "Farmer's Carry", sets: "4 x 40m" },
      { name: "Burpees / Rower intervals", sets: "8 x 30s" },
      { name: "Carry / loaded-hold practice", sets: "progressive" },
    ],
  },
];

/* ---------- Calisthenics skill program (warmup + progressions) ---------- */
DATA.calisthenics = {
  warmup: [
    { id: "wu_elbow_rot", label: "Elbow rotations" },
    { id: "wu_wrist_rot", label: "Wrist rotations" },
    { id: "wu_hip_side", label: "Hip side stretch" },
    { id: "wu_band_shoulder", label: "Banded shoulder press" },
    { id: "wu_wrist_pushup", label: "Wrist pushups" },
    { id: "wu_wrist_circle", label: "Wrist circles (slow)" },
  ],
  sections: [
    {
      id: "push", label: "Push",
      exercises: [
        {
          id: "push_incline", label: "Pushups",
          progressions: [
            { label: "Incline / knee pushups", cue: "Full ROM, ribs down" },
            { label: "Pushups", cue: "Chest to floor, elbows 45°" },
            { label: "Knuckle / bar pushups", cue: "Neutral wrists on parallettes or fists" },
            { label: "Isometric hold", cue: "Bottom or mid hold 20–45s" },
          ],
        },
        {
          id: "push_dips", label: "Dips",
          progressions: [
            { label: "Bench dips", cue: "Feet close, shoulders down" },
            { label: "Parallel bar dips", cue: "Full depth, lockout at top" },
            { label: "Ring dips", cue: "Rings turned out at top" },
          ],
        },
        {
          id: "push_pike", label: "Pike pushups",
          progressions: [
            { label: "Pike pushups", cue: "Hips high, head between hands" },
            { label: "Elevated pike", cue: "Feet on box or bench" },
            { label: "Wall HSPU negatives", cue: "Slow 3–5s lowering" },
          ],
        },
      ],
    },
    {
      id: "pull", label: "Pull",
      exercises: [
        {
          id: "pull_row", label: "Rows",
          progressions: [
            { label: "Assisted rows", cue: "Band or high bar, body straight" },
            { label: "Rows / Australian pullup", cue: "Chest to bar each rep" },
          ],
        },
        {
          id: "pull_deadhang", label: "Dead hang → wide-grip pullup",
          progressions: [
            { label: "Dead hang", cue: "Wide grip, shoulders packed, 20–40s" },
            { label: "Scap pullups", cue: "Depress and retract without bending elbows" },
            { label: "Wide-grip pullup", cue: "Chin above bar, lats squeezed at top" },
          ],
        },
        {
          id: "pull_pullup", label: "Pullups",
          progressions: [
            { label: "Assisted pullups", cue: "Band or foot assist" },
            { label: "Pullups", cue: "Full ROM, no kip" },
            { label: "Weighted pullups", cue: "+2.5 kg when 8 clean reps" },
          ],
        },
      ],
    },
    {
      id: "core", label: "Core",
      exercises: [
        {
          id: "core_hollow", label: "Hollow body / Superman",
          progressions: [
            { label: "Hollow body hold", cue: "Lower back pressed to floor" },
            { label: "Superman hold", cue: "Lift chest and legs, arms forward" },
            { label: "Hollow ↔ Superman", cue: "Slow transitions, no sag" },
          ],
        },
        {
          id: "core_raise", label: "Knee raises → L raises",
          progressions: [
            { label: "Knee raises", cue: "Posterior pelvic tilt" },
            { label: "L raises", cue: "Legs straight, slow negative" },
            { label: "Hanging L-raise", cue: "Pause at parallel" },
          ],
        },
        {
          id: "core_lsit", label: "L-sit",
          progressions: [
            { label: "Foot-supported L-sit", cue: "Lift one foot at a time" },
            { label: "Tuck L-sit", cue: "Knees to chest, hips above hands" },
            { label: "Full L-sit", cue: "Legs parallel to floor, pointed toes" },
          ],
        },
      ],
    },
    {
      id: "legs", label: "Legs",
      exercises: [
        {
          id: "legs_squat", label: "Air squat",
          progressions: [
            { label: "Air squat", cue: "Knees track toes, depth below parallel" },
            { label: "Tempo squat", cue: "3s down, 1s pause" },
            { label: "Jump squat", cue: "Soft landing, same depth" },
          ],
        },
        {
          id: "legs_sissy", label: "Knee press / Sissy squats",
          progressions: [
            { label: "Wall-assisted sissy", cue: "Hands on wall for balance" },
            { label: "Sissy squat", cue: "Knees forward, torso upright" },
          ],
        },
        {
          id: "legs_pistol", label: "Pistol / Shrimp squats",
          progressions: [
            { label: "Assisted pistol", cue: "Band or doorframe hold" },
            { label: "Pistol squat", cue: "Full depth, control on the way down" },
            { label: "Shrimp squat", cue: "Rear knee taps floor behind you" },
          ],
        },
      ],
    },
  ],
};

/* ---------- Vegetarian protein sources ---------- */
DATA.proteinFoods = [
  { food: "Paneer (100g)", protein: 18 },
  { food: "Tofu (100g)", protein: 12 },
  { food: "Soy chunks (50g dry)", protein: 26 },
  { food: "Dal cooked (1 bowl)", protein: 9 },
  { food: "Chana / chickpeas (1 bowl)", protein: 15 },
  { food: "Rajma (1 bowl)", protein: 13 },
  { food: "Curd (1 cup)", protein: 8 },
  { food: "Milk (1 glass)", protein: 8 },
  { food: "Greek yogurt (150g)", protein: 15 },
  { food: "Whey scoop (if allowed)", protein: 24 },
  { food: "Peanuts (50g)", protein: 13 },
  { food: "Eggs (if eaten, 2)", protein: 12 },
];

/* ---------- CSE: weekly DSA topic schedule ---------- */
/* Sunday grooming reset (P preset) */
DATA.groomingChecklist = [
  { id: "hair", label: "Haircut or hairstyle plan" },
  { id: "hygiene", label: "Deodorant / perfume hygiene" },
  { id: "shoes", label: "Clean shoes" },
  { id: "clothes", label: "Better-fitting clothes check" },
  { id: "colors", label: "Outfit colors: black, white, navy, grey, olive, beige" },
  { id: "posture", label: "Posture check (from fitness)" },
  { id: "skin", label: "Skin basics: wash, moisturizer, sunscreen" },
];

DATA.dsaSchedule = [
  { day: "Mon", topic: "Arrays / strings / prefix / hashmaps" },
  { day: "Tue", topic: "Recursion / backtracking" },
  { day: "Wed", topic: "Linked list / stack / queue / binary search" },
  { day: "Thu", topic: "Trees / graphs" },
  { day: "Fri", topic: "Dynamic programming basics" },
  { day: "Sat", topic: "Contest or timed problem set" },
  { day: "Sun", topic: "Review mistakes (error journal)" },
];

DATA.languages = [
  { id: "cpp", name: "C++", note: "Competitive programming, Codeforces, speed, DSA depth" },
  { id: "java", name: "Java", note: "If college / placements are Java-heavy" },
  { id: "python", name: "Python", note: "Scripting, ML, automation, quick tools (great secondary)" },
];

/* ---------- Project ideas ---------- */
DATA.projectIdeas = [
  { id: "lifeos", name: "This app", note: "Extend and deploy" },
  { id: "spaced", name: "College notes + spaced repetition app", note: "Anki-style, helps your own marks" },
  { id: "hackfinder", name: "Hackathon team finder / event tracker", note: "Solves a real student pain" },
  { id: "cfanalytics", name: "LeetCode / Codeforces analytics dashboard", note: "API + charts + auth" },
  { id: "studyplanner", name: "AI study planner with calendar + habits", note: "Calendar, DB, AI assist" },
];

DATA.projectMilestones = [
  { week: "Wk 1-2", goal: "Scope, wireframe, repo + README skeleton" },
  { week: "Wk 3-4", goal: "Core data model + main UI working" },
  { week: "Wk 5-6", goal: "MVP feature complete locally" },
  { week: "Wk 7-8", goal: "Auth / DB / API + the one hard technical challenge" },
  { week: "Wk 9-10", goal: "Polish UI, add screenshots to README" },
  { week: "Wk 11-12", goal: "Deploy demo, write-up, share & get feedback" },
];

/* ---------- Flute curriculum ---------- */
DATA.fluteStages = [
  { phase: "Weeks 1-2", focus: "Breath control, clean notes, finger placement" },
  { phase: "Weeks 3-6", focus: "Scales + simple songs" },
  { phase: "Weeks 7-12", focus: "3 polished songs you can confidently play" },
];

/* Seed nodes for flute path map (Duolingo-style) — positions are layout hints */
DATA.flutePathSeed = [
  { title: "Posture & hold", icon: "🪈", phase: "Weeks 1-2", order: 0, x: 24, y: 100, schedule: { daysOfWeek: [1, 3, 5], minutes: 15 } },
  { title: "Breath control", icon: "💨", phase: "Weeks 1-2", order: 1, x: 112, y: 60, schedule: { daysOfWeek: [1, 3, 5], minutes: 20 } },
  { title: "Clean notes Sa Re Ga", icon: "🎵", phase: "Weeks 1-2", order: 2, x: 200, y: 110, schedule: { daysOfWeek: [2, 4, 6], minutes: 20 } },
  { title: "Finger placement", icon: "✋", phase: "Weeks 1-2", order: 3, x: 288, y: 70, schedule: { daysOfWeek: [1, 3, 5], minutes: 20 } },
  { title: "Long tones", icon: "〰️", phase: "Weeks 3-4", order: 4, x: 376, y: 120, schedule: { daysOfWeek: [1, 2, 3, 4, 5], minutes: 20 } },
  { title: "Major scale", icon: "📈", phase: "Weeks 3-4", order: 5, x: 464, y: 60, schedule: { daysOfWeek: [1, 3, 5], minutes: 25 } },
  { title: "Simple melody 1", icon: "🎶", phase: "Weeks 5-6", order: 6, x: 552, y: 100, schedule: { daysOfWeek: [2, 4, 6], minutes: 25 } },
  { title: "Simple melody 2", icon: "🎶", phase: "Weeks 5-6", order: 7, x: 640, y: 70, schedule: { daysOfWeek: [1, 3, 5], minutes: 25 } },
  { title: "Polish song A", icon: "⭐", phase: "Weeks 7-9", order: 8, x: 728, y: 120, schedule: { daysOfWeek: [1, 2, 3, 4, 5, 6], minutes: 30 } },
  { title: "Polish song B", icon: "⭐", phase: "Weeks 7-9", order: 9, x: 816, y: 60, schedule: { daysOfWeek: [1, 3, 5], minutes: 30 } },
  { title: "Polish song C", icon: "⭐", phase: "Weeks 10-12", order: 10, x: 904, y: 100, schedule: { daysOfWeek: [1, 3, 5], minutes: 30 } },
  { title: "Record & review", icon: "🎙️", phase: "Weeks 10-12", order: 11, x: 992, y: 70, schedule: { daysOfWeek: [6], minutes: 30 } },
];

/* DSA path seed from weekly schedule */
DATA.dsaPathSeed = function () {
  return (DATA.dsaSchedule || []).map((d, i) => ({
    title: d.topic,
    icon: ["📊", "🔍", "🌲", "📐", "🔗", "🧮", "🎯"][i % 7],
    phase: d.day,
    order: i,
    x: 24 + i * 100,
    y: 80 + (i % 2) * 60,
    schedule: { daysOfWeek: [{ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[d.day] ?? 1], minutes: 90 },
  }));
};

/* ---------- Opportunity categories ---------- */
DATA.oppTypes = ["Hackathon", "GSoC / Open Source", "Contest", "Internship", "College club", "Research"];
DATA.oppStatuses = ["Spotted", "Preparing", "Applied", "In progress", "Done", "Dropped"];

/* ---------- Someday hobbies backlog (suggestions) ---------- */
DATA.somedayHobbies = [
  "Whistling", "Social dance", "Photography", "Public speaking", "Cooking",
  "Chess (1000+ elo)", "Calisthenics skills", "Personal finance / investing",
  "Writing / blogging", "Morse code", "Sketching", "Music production",
];

/* ---------- Anti-doomscroll rules ---------- */
DATA.antiDoom = [
  "No phone first 45 min after waking",
  "No phone in bed",
  "Social media only in 2 fixed 15-min windows/day",
  "Disable the worst app during deep-work weeks",
  "Capture random thoughts to the Idea backlog, not the feed",
];

DATA.journalPrompts = [
  "What matters today?",
  "What am I avoiding?",
  "What result will prove today was good?",
  "What thought should go to the backlog instead of distracting me now?",
];

DATA.hardRules = [
  "No more than 3 active life upgrades at once (Fitness, CSE, Flute now)",
  "Everything else is maintenance or backlog",
  "Weekly review decides changes, not mood swings",
  "Track outputs, not vibes",
  "Sleep is part of ambition",
  "Never miss twice",
];

/* ---------- 12-week success metrics ---------- */
DATA.successMetrics = [
  { label: "Workouts completed", target: 40, key: "workouts" },
  { label: "DSA problems (with notes)", target: 100, key: "dsa" },
  { label: "Contests / timed sets", target: 10, key: "contests" },
  { label: "Flute songs playable", target: 3, key: "fluteSongs" },
];

/* ---------- Custom-task categories (for editable tasks) ---------- */
DATA.taskCategories = ["today", "fitness", "math", "coding", "hobbies", "general"];

/* ---------- Time-tracking categories (free to extend) ---------- */
DATA.timeCategories = ["DSA", "Math", "Core CS", "Project", "Reading", "Flute", "Meditation", "Music", "Fitness", "Other"];

/* ---------- Suggested starter reminders ---------- */
DATA.reminderIdeas = [
  "Join the Codeforces round (Fri)",
  "Check Unstop for hackathons (Sat)",
  "1 hour: research / read a paper (Sat)",
  "Update LeetCode streak",
  "Review the week + plan next (Sun)",
];

/* ---------- Finance defaults ---------- */
DATA.accountTypes = ["cash", "bank", "card", "wallet", "savings"];
DATA.financeCategories = {
  expense: ["Food", "Transport", "Rent", "Education", "Subscriptions", "Health", "Shopping", "Entertainment", "Project", "Gym", "Other"],
  income: ["Allowance", "Stipend", "Freelance", "Scholarship", "Gift", "Other"],
};

/* Areas that can receive a password lock from Settings → Privacy */
DATA.lockableAreas = [
  { id: "today", label: "Today" },
  { id: "inbox", label: "Inbox" },
  { id: "calendar", label: "Calendar" },
  { id: "goals", label: "Goals" },
  { id: "matrix", label: "Matrix" },
  { id: "horizon", label: "Horizon" },
  { id: "reminders", label: "Reminders" },
  { id: "focus", label: "Focus & Time" },
  { id: "academics", label: "Academics" },
  { id: "cse", label: "Coding" },
  { id: "practice", label: "Practice Log" },
  { id: "curriculum", label: "Curriculum" },
  { id: "project", label: "Project" },
  { id: "opportunities", label: "Opportunities" },
  { id: "fitness", label: "Fitness" },
  { id: "nutrition", label: "Nutrition" },
  { id: "flute", label: "Flute" },
  { id: "trackers", label: "Trackers" },
  { id: "finance", label: "Finance (entire section)" },
  { id: "finance:ious", label: "Finance → IOUs only" },
  { id: "journal", label: "Journal" },
  { id: "ideas", label: "Ideas" },
  { id: "canvas", label: "Idea Canvas" },
  { id: "resources", label: "Resources" },
  { id: "vault", label: "Knowledge Vault" },
  { id: "documents", label: "Document Vault" },
  { id: "sections", label: "Custom Sections (list)" },
  { id: "identity", label: "Identity" },
  { id: "reviews", label: "Reviews" },
  { id: "analytics", label: "Analytics" },
  { id: "history", label: "History" },
];

/* ---------- Wheel of Life domains ---------- */
DATA.lifeDomains = [
  { key: "career", label: "Career / CSE" },
  { key: "health", label: "Health & fitness" },
  { key: "money", label: "Money" },
  { key: "learning", label: "Learning" },
  { key: "relationships", label: "Relationships" },
  { key: "hobbies", label: "Hobbies" },
  { key: "mind", label: "Mind & peace" },
  { key: "fun", label: "Fun & play" },
];

/* ---------- Identity status cycle ---------- */
DATA.identityStatuses = ["aspirational", "developing", "integrated"];

/* ---------- Custom tracker presets ---------- */
DATA.trackerPresets = [
  { name: "Meditation", icon: "🧘", type: "number", unit: "min" },
  { name: "Music practice", icon: "🎵", type: "number", unit: "min" },
  { name: "Reading", icon: "📖", type: "number", unit: "pages" },
  { name: "Cold shower", icon: "🚿", type: "habit", unit: "" },
  { name: "Thoughts log", icon: "💭", type: "note", unit: "" },
];

/* ---------- Seed curriculum tracks (GATE CSE-aligned) ----------
   Each topic has SUBTOPICS with hour estimates; a topic's total time is the sum
   of its subtopics. The schedule is computed from each track's weekly study hours
   (time-based, not literal months). Everything is local + deterministic + editable. */
DATA.seedCurriculum = {
  tracks: [
    {
      id: "math", name: "Mathematics", icon: "∑", weeklyHours: 6,
      // Your chosen order, broken into GATE-relevant subtopics with hours
      topics: [
        { title: "Discrete Mathematics", detail: "Sets, relations, lattices — the CS backbone.", subtopics: [
          { title: "Sets, relations, functions", hours: 8 },
          { title: "Partial orders & lattices", hours: 6 },
          { title: "Boolean algebra", hours: 5 },
          { title: "Recurrence relations", hours: 6 },
        ]},
        { title: "Proofs & Logic", detail: "Propositional/first-order logic, proof techniques.", subtopics: [
          { title: "Propositional logic", hours: 5 },
          { title: "Predicate / first-order logic", hours: 6 },
          { title: "Proof techniques (induction, contradiction, contrapositive)", hours: 8 },
          { title: "Normal forms & inference", hours: 5 },
        ]},
        { title: "Linear Algebra", detail: "Matrices, vector spaces, eigenvalues. MIT 18.06.", subtopics: [
          { title: "Matrices & determinants", hours: 6 },
          { title: "Systems of linear equations", hours: 6 },
          { title: "Vector spaces & rank", hours: 8 },
          { title: "Eigenvalues & eigenvectors", hours: 8 },
          { title: "LU decomposition", hours: 4 },
        ]},
        { title: "Calculus", detail: "Limits to multivariable. MIT 18.01/18.02.", subtopics: [
          { title: "Limits & continuity", hours: 5 },
          { title: "Differentiation, maxima/minima", hours: 7 },
          { title: "Integration", hours: 7 },
          { title: "Mean value theorems", hours: 4 },
          { title: "Multivariable & partial derivatives", hours: 8 },
        ]},
        { title: "Probability", detail: "Random variables, distributions, Bayes.", subtopics: [
          { title: "Axioms & conditional probability", hours: 6 },
          { title: "Random variables", hours: 7 },
          { title: "Distributions (binomial, Poisson, normal, uniform, exp)", hours: 8 },
          { title: "Expectation & variance", hours: 5 },
        ]},
        { title: "Statistics", detail: "Estimation, testing, regression.", subtopics: [
          { title: "Descriptive statistics", hours: 4 },
          { title: "Estimation & sampling", hours: 6 },
          { title: "Hypothesis testing", hours: 6 },
          { title: "Regression & correlation", hours: 6 },
        ]},
        { title: "Graph Theory", detail: "Paths, trees, flows, coloring.", subtopics: [
          { title: "Representations & traversals", hours: 5 },
          { title: "Connectivity & trees", hours: 6 },
          { title: "Shortest paths & MST", hours: 7 },
          { title: "Matching & coloring", hours: 6 },
          { title: "Network flow", hours: 6 },
        ]},
        { title: "Combinatorics", detail: "Counting, generating functions.", subtopics: [
          { title: "Counting principles", hours: 5 },
          { title: "Permutations & combinations", hours: 5 },
          { title: "Pigeonhole & inclusion-exclusion", hours: 5 },
          { title: "Generating functions", hours: 7 },
        ]},
        { title: "Optimization", detail: "LP, convexity, gradients.", subtopics: [
          { title: "Linear programming & simplex", hours: 8 },
          { title: "Duality", hours: 5 },
          { title: "Convexity", hours: 6 },
          { title: "Gradient methods", hours: 7 },
        ]},
        { title: "Numerical Analysis", detail: "Error, root-finding, interpolation.", subtopics: [
          { title: "Error & floating point", hours: 4 },
          { title: "Root-finding (Newton, bisection)", hours: 6 },
          { title: "Interpolation", hours: 5 },
          { title: "Numerical integration", hours: 5 },
        ]},
        { title: "Information Theory", detail: "Entropy, coding, channels.", subtopics: [
          { title: "Entropy & information", hours: 6 },
          { title: "Source coding / compression", hours: 6 },
          { title: "Channel capacity", hours: 6 },
          { title: "Error-correcting codes", hours: 6 },
        ]},
        { title: "Abstract Algebra", detail: "Groups, rings, fields.", subtopics: [
          { title: "Groups", hours: 8 },
          { title: "Rings", hours: 6 },
          { title: "Fields", hours: 6 },
          { title: "Applications (crypto, coding theory)", hours: 6 },
        ]},
        { title: "Complexity Theory", detail: "P vs NP, reductions.", subtopics: [
          { title: "Asymptotics & models of computation", hours: 5 },
          { title: "P, NP, NP-complete", hours: 8 },
          { title: "Reductions", hours: 7 },
          { title: "Undecidability & hierarchy", hours: 6 },
        ]},
      ],
    },
    {
      id: "dsa", name: "DSA & Algorithms", icon: "⌨", weeklyHours: 8,
      topics: [
        { title: "Arrays, strings, hashing", detail: "Two pointers, sliding window, prefix sums.", subtopics: [
          { title: "Two pointers & sliding window", hours: 4 },
          { title: "Prefix sums & difference arrays", hours: 3 },
          { title: "Hashing patterns", hours: 4 },
        ]},
        { title: "Recursion & backtracking", detail: "Unlocks trees, graphs, DP.", subtopics: [
          { title: "Recursion fundamentals", hours: 4 },
          { title: "Backtracking (subsets, permutations, N-queens)", hours: 6 },
        ]},
        { title: "Linked lists, stacks, queues", detail: "Pointers, monotonic stacks, deques.", subtopics: [
          { title: "Linked list operations", hours: 4 },
          { title: "Stacks & monotonic stack", hours: 4 },
          { title: "Queues & deques", hours: 3 },
        ]},
        { title: "Searching & sorting", detail: "Binary search on answer, comparators.", subtopics: [
          { title: "Binary search & variants", hours: 5 },
          { title: "Sorting algorithms & analysis", hours: 4 },
        ]},
        { title: "Trees & BSTs", detail: "Traversals, recursion on trees.", subtopics: [
          { title: "Binary tree traversals", hours: 5 },
          { title: "BST operations & invariants", hours: 5 },
          { title: "Heaps & priority queues", hours: 5 },
        ]},
        { title: "Graphs (BFS / DFS)", detail: "Most interview problems live here.", subtopics: [
          { title: "BFS / DFS", hours: 5 },
          { title: "Topological sort & cycles", hours: 4 },
          { title: "Union-Find (DSU)", hours: 4 },
        ]},
        { title: "Greedy & divide-and-conquer", detail: "Exchange arguments, recurrences.", subtopics: [
          { title: "Greedy patterns", hours: 5 },
          { title: "Divide & conquer", hours: 5 },
        ]},
        { title: "Dynamic programming", detail: "The boss level.", subtopics: [
          { title: "1D & 2D DP", hours: 6 },
          { title: "Knapsack family", hours: 4 },
          { title: "Interval & tree DP", hours: 6 },
        ]},
        { title: "Advanced graphs", detail: "Dijkstra, MST, flow.", subtopics: [
          { title: "Dijkstra / Bellman-Ford / Floyd-Warshall", hours: 6 },
          { title: "MST (Kruskal, Prim)", hours: 4 },
        ]},
      ],
    },
    {
      id: "gatecs", name: "GATE CSE Core", icon: "🎓", weeklyHours: 8,
      topics: [
        { title: "Digital Logic", detail: "Number systems to sequential circuits.", subtopics: [
          { title: "Number systems & Boolean algebra", hours: 5 },
          { title: "Combinational circuits", hours: 6 },
          { title: "Sequential circuits", hours: 6 },
          { title: "Minimization (K-maps)", hours: 4 },
        ]},
        { title: "Computer Organization & Architecture", detail: "Instructions to memory hierarchy.", subtopics: [
          { title: "Machine instructions & addressing", hours: 5 },
          { title: "ALU & datapath", hours: 5 },
          { title: "Pipelining & hazards", hours: 7 },
          { title: "Memory hierarchy & cache", hours: 7 },
          { title: "I/O & interrupts", hours: 4 },
        ]},
        { title: "Theory of Computation", detail: "Automata to decidability.", subtopics: [
          { title: "Regular languages & finite automata", hours: 7 },
          { title: "Context-free languages & PDA", hours: 7 },
          { title: "Turing machines", hours: 6 },
          { title: "Decidability & undecidability", hours: 6 },
        ]},
        { title: "Compiler Design", detail: "Lexing to code generation.", subtopics: [
          { title: "Lexical analysis", hours: 4 },
          { title: "Parsing (LL, LR)", hours: 8 },
          { title: "Syntax-directed translation", hours: 5 },
          { title: "Intermediate code & optimization", hours: 6 },
        ]},
        { title: "Operating Systems", detail: "Processes to file systems.", subtopics: [
          { title: "Processes, threads, scheduling", hours: 7 },
          { title: "Synchronization & deadlocks", hours: 8 },
          { title: "Memory & virtual memory", hours: 8 },
          { title: "File systems", hours: 4 },
        ]},
        { title: "Databases", detail: "ER to transactions.", subtopics: [
          { title: "ER model & relational algebra", hours: 6 },
          { title: "SQL", hours: 6 },
          { title: "Normalization", hours: 5 },
          { title: "Transactions & concurrency", hours: 6 },
          { title: "Indexing (B/B+ trees)", hours: 4 },
        ]},
        { title: "Computer Networks", detail: "Layering to security basics.", subtopics: [
          { title: "Layering & TCP/IP model", hours: 5 },
          { title: "Routing & switching", hours: 7 },
          { title: "Transport (TCP/UDP)", hours: 6 },
          { title: "Application protocols", hours: 4 },
          { title: "Network security basics", hours: 4 },
        ]},
      ],
    },
    {
      id: "physics", name: "Physics (free time)", icon: "⚛", weeklyHours: 3,
      topics: [
        { title: "Classical mechanics", detail: "Feynman Lectures Vol 1.", subtopics: [
          { title: "Kinematics & Newton's laws", hours: 6 },
          { title: "Energy & momentum", hours: 5 },
          { title: "Rotational dynamics", hours: 5 },
        ]},
        { title: "Waves & oscillations", detail: "Bridges to signals.", subtopics: [
          { title: "Simple harmonic motion", hours: 4 },
          { title: "Waves & resonance", hours: 5 },
        ]},
        { title: "Electromagnetism", detail: "Griffiths.", subtopics: [
          { title: "Electrostatics", hours: 6 },
          { title: "Magnetostatics", hours: 6 },
          { title: "Maxwell's equations", hours: 8 },
        ]},
        { title: "Quantum mechanics (intro)", detail: "Needs linear algebra first.", subtopics: [
          { title: "Wavefunctions & Schrodinger eq.", hours: 8 },
          { title: "Operators & measurement", hours: 6 },
        ]},
      ],
    },
  ],
};
