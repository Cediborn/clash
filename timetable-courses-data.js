// UG Level 100 course catalog — powers the course-code datalist when
// adding a new course. Same catalog as before.
const UG_COURSES = [
  { code: "UGRC 110", title: "Academic Writing I" },
  { code: "UGRC 120", title: "Numeracy Skills" },
  { code: "UGRC 150", title: "Critical Thinking and Practical Reasoning" },
  { code: "UGBS 101", title: "Introduction to Business Administration" },
  { code: "ECON 101", title: "Introduction to Economics I (Microeconomics)" },
  { code: "POLI 111", title: "Introduction to the Study of Political Science" },
  { code: "PSYC 101", title: "Elements of Psychology" },
  { code: "DCIT 101", title: "Introduction to Computer Science I" },
  { code: "DCIT 102", title: "Introduction to Computer Science II" },
  { code: "DCIT 103", title: "Office Productivity Tools" },
  { code: "DCIT 104", title: "Programming / Program Design" },
  { code: "MATH 121", title: "Algebra and Trigonometry" },
  { code: "MATH 122", title: "Calculus I" },
  { code: "MATH 126", title: "Calculus II" },
  { code: "STAT 111", title: "Introduction to Statistics and Probability I" },
  { code: "STAT 112", title: "Introduction to Statistics and Probability II" },
  { code: "CHEM 111", title: "General Chemistry I" },
  { code: "PHYS 143", title: "Mechanics and Thermal Physics" },
  { code: "BIOL 111", title: "Introductory Cell Biology and Genetics" },
];

// Demo data for "Load sample" — a small, realistic multi-group course set.
// Each course has 2-3 groups; each group has 1-2 weekly sessions.
// Deliberately includes enough overlap that generation/ranking has
// real choices to make (not just one possible combination).
const SAMPLE_COURSES = [
  {
    id: "smp-c1", code: "MATH 122", title: "Calculus I",
    groups: [
      { id: "smp-g1", label: "Group 1", lecturer: "Dr. Mensah",
        sessions: [{ day: "MON", start: "09:30", end: "11:30", venue: "STAT 002" }] },
      { id: "smp-g2", label: "Group 2", lecturer: "Dr. Owusu",
        sessions: [{ day: "TUE", start: "07:30", end: "09:30", venue: "STAT 004" }] },
      { id: "smp-g3", label: "Group 3", lecturer: "Dr. Mensah",
        sessions: [{ day: "THU", start: "09:30", end: "11:30", venue: "STAT 002" }] },
    ]
  },
  {
    id: "smp-c2", code: "STAT 112", title: "Statistics & Probability II",
    groups: [
      { id: "smp-g4", label: "Group GK-D", lecturer: "Prof. Adjei",
        sessions: [{ day: "TUE", start: "17:30", end: "19:20", venue: "STAT 002" }] },
      { id: "smp-g5", label: "Group GK-A", lecturer: "Prof. Adjei",
        sessions: [{ day: "FRI", start: "15:30", end: "17:20", venue: "JQB 09" }] },
    ]
  },
  {
    id: "smp-c3", code: "DCIT 104", title: "Programming / Program Design",
    groups: [
      { id: "smp-g6", label: "Group 2", lecturer: "Dr. Kwarteng",
        sessions: [
          { day: "MON", start: "17:30", end: "19:20", venue: "JQB 22" },
          { day: "THU", start: "18:30", end: "19:20", venue: "JQB 19" }
        ] },
      { id: "smp-g7", label: "Group 4", lecturer: "Dr. Ampofo",
        sessions: [{ day: "WED", start: "13:30", end: "15:20", venue: "JQB 22" }] },
    ]
  },
  {
    id: "smp-c4", code: "UGRC 110", title: "Academic Writing I",
    groups: [
      { id: "smp-g8", label: "Group 19", lecturer: "Mr. Boateng",
        sessions: [{ day: "WED", start: "09:30", end: "11:20", venue: "Humanities Block" }] },
      { id: "smp-g9", label: "Group 22", lecturer: "Mrs. Asante",
        sessions: [{ day: "FRI", start: "07:30", end: "09:20", venue: "Humanities Block" }] },
    ]
  },
  {
    id: "smp-c5", code: "MATH 126", title: "Calculus II",
    groups: [
      { id: "smp-g10", label: "Group 1", lecturer: "Dr. Owusu",
        sessions: [{ day: "TUE", start: "08:30", end: "10:20", venue: "STAT 002" }] },
      { id: "smp-g11", label: "Group 3", lecturer: "Dr. Frimpong",
        sessions: [{ day: "THU", start: "13:30", end: "15:20", venue: "STAT 004" }] },
    ]
  },
];
