/*
  PROJECTS — add one object per project. Copy an entry, change the values, save.

  name         (required) Project name.
  summary      (required) One line. Shown on cards and in search.
  area         (required) "ai" | "data" | "hardware" | "fun". Groups projects and colours the label.
  year         (optional) Number, e.g. 2025.
  status       (optional) "active" | "complete" | "in-progress".
  result       (optional) Short before → after or headline number, shown on the right, e.g. "p99 −62%".
  featured     (optional) true = also shown on the home page.
  tags         (optional) List of tools, e.g. ["Python", "CUDA"].
  links        (optional) List of { label, url }, e.g. [{ label: "GitHub", url: "https://..." }].
  draft        (optional) true = hidden everywhere. Use it while you're still writing an entry.
*/
window.PROJECTS = [
  {
    name: "Your inference project",
    summary: "What was slow, what you changed, and what it bought.",
    area: "ai",
    year: 2026,
    status: "complete",
    result: "p99 −x%",
    featured: true,
    tags: ["vLLM", "CUDA"],
    links: [{ label: "Write-up", url: "#" }, { label: "GitHub", url: "#" }],
    draft: true
  },
  {
    name: "PC / Server Build",
    summary: "A custom desktop that doubles as a home server for file storage, ML workloads and high-performance computing.",
    area: "hardware",
    status: "complete",
    result: "Home lab",
    featured: true,
    tags: ["Hardware", "NAS", "Linux"],
    links: []
  },
  {
    name: "F1 Data Analyzer",
    summary: "Scrapes live F1 standings and automates the championship maths I used to do by hand, with charts for drivers and constructors.",
    area: "data",
    status: "in-progress",
    result: "Manual → automatic",
    featured: true,
    tags: ["Python", "BeautifulSoup", "Data viz"],
    links: [{ label: "GitHub", url: "https://github.com/AyushSehgal/f1_analysis" }]
  },
  {
    name: "Expenses Calculator",
    summary: "Takes a bank statement PDF, categorises spending automatically and suggests better habits.",
    area: "data",
    status: "in-progress",
    result: "Manual → automatic",
    featured: true,
    tags: ["Python", "PDF parsing"],
    links: [{ label: "GitHub", url: "https://github.com/AyushSehgal/finance_summarizer" }]
  },
  {
    name: "Spotify Calendar",
    summary: "Pulls your listening history through the Spotify API and lays it out as a calendar, to see how your taste changes over time.",
    area: "fun",
    status: "in-progress",
    tags: ["Python", "Spotify API", "OAuth"],
    links: []
  }
];
