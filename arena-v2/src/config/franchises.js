export const FRANCHISES = [
  { code: "CSK", name: "Chennai Super Kings" },
  { code: "DC", name: "Delhi Capitals" },
  { code: "GT", name: "Gujarat Titans" },
  { code: "KKR", name: "Kolkata Knight Riders" },
  { code: "LSG", name: "Lucknow Super Giants" },
  { code: "MI", name: "Mumbai Indians" },
  { code: "PBKS", name: "Punjab Kings" },
  { code: "RCB", name: "Royal Challengers Bengaluru" },
  { code: "RR", name: "Rajasthan Royals" },
  { code: "SRH", name: "Sunrisers Hyderabad" }
];
export const SEATS_PER_FRANCHISE = 3;
export const ALL_SEATS = FRANCHISES.flatMap(team =>
  Array.from({ length: SEATS_PER_FRANCHISE }, (_, i) => ({
    id: team.code + "-" + (i + 1),
    franchise: team.code,
    role: ["Owner", "Coach", "Analyst"][i]
  }))
);