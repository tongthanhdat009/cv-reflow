import { type CV, entry, type fields, type Section } from "./model.ts";
import type { TemplateId } from "./templates.ts";

type Values<S extends Section> = Record<(typeof fields)[S][number], string>;

type Profile = {
  contact: Omit<Values<"Contact">, "Website" | "Role title" | "Additional details">;
  summary: string;
  experience: Omit<Values<"Experience">, "Location" | "Link">[];
  education: Omit<Values<"Education">, "Description">;
  skills: string[];
  project: Omit<Values<"Projects">, "Link" | "Subtitle" | "Year or period"> & { Link?: string };
};

const profiles: Record<TemplateId, Profile> = {
  classic: {
    contact: {
      "Full name": "Trần Hà Lan",
      Location: "Đà Nẵng, Vietnam",
      Email: "lan@example.com",
      Phone: "090 123 4567",
    },
    summary:
      "Product designer working on public transport and wayfinding. I ride bus routes with commuters to learn where they lose time, then test new maps and ticket screens at the stop.",
    experience: [
      {
        "Job title": "Product Designer",
        Company: "Đường Mây",
        "Start date": "Apr 2021",
        "End date": "May 2024",
        Description:
          "Tested a bus route planner with 24 daily commuters. Added nearby landmarks to search results so riders could tell opposite stops apart. In a second round, 21 riders picked the right stop on their first try.",
      },
      {
        "Job title": "UI Designer",
        Company: "Nếp Studio",
        "Start date": "Feb 2019",
        "End date": "Mar 2021",
        Description:
          "Designed ticket screens and a shared library of 32 components. Worked with engineers to keep fares legible on small phones and tested Vietnamese typefaces in direct sunlight.",
      },
    ],
    education: {
      School: "University of Đà Nẵng",
      Degree: "BA in Graphic Design",
      "Year or period": "2018",
    },
    skills: ["Figma", "Prototyping", "User research", "Usability testing", "Wayfinding"],
    project: {
      "Project name": "Đà Nẵng by bus",
      Description:
        "Mapped step-free access at 48 bus stops with local wheelchair users. Published a bilingual pocket guide with photos of each boarding point and its nearest crossing.",
    },
  },
  atlas: {
    contact: {
      "Full name": "Daniel Park",
      Location: "Seattle, WA",
      Email: "daniel.park@example.com",
      Phone: "206 555 0142",
    },
    summary:
      "Software engineer building order and inventory systems for independent retailers. I work on the services that keep stock counts accurate when customers shop online and in stores at the same time.",
    experience: [
      {
        "Job title": "Software Engineer",
        Company: "Northline Commerce",
        "Start date": "Mar 2022",
        "End date": "Oct 2025",
        Description:
          "Built a reservation service that held stock during checkout for 180 stores. Cut oversold orders by 64% in the first quarter. Added a replay tool so support staff could resolve stalled orders without engineering help.",
      },
      {
        "Job title": "Backend Developer",
        Company: "Parcel Grove",
        "Start date": "Jul 2019",
        "End date": "Feb 2022",
        Description:
          "Connected four shipping carriers to a single tracking API. Added duplicate detection and retry limits that kept customers from receiving repeated delivery notices during carrier outages. Wrote a simulator to test delayed and out-of-order updates before each release.",
      },
    ],
    education: {
      School: "University of Washington",
      Degree: "BS in Computer Science",
      "Year or period": "2019",
    },
    skills: ["Go", "TypeScript", "PostgreSQL", "Redis", "AWS", "Docker", "OpenTelemetry"],
    project: {
      "Project name": "Stockroom",
      Description:
        "Built an offline barcode scanner for a neighborhood food bank. Volunteers can count donations on their phones and sync a shift's records when they regain Wi-Fi.",
    },
  },
  folio: {
    contact: {
      "Full name": "Emma Laurent",
      Location: "Montréal, QC",
      Email: "emma.laurent@example.com",
      Phone: "514 555 0138",
    },
    summary:
      "Financial analyst focused on grocery retail. I help buyers see how freight rates, supplier terms and seasonal demand affect the margin on each product before they commit to a purchase.",
    experience: [
      {
        "Job title": "Financial Analyst",
        Company: "Verdier Foods",
        "Start date": "Jan 2023",
        "End date": "Nov 2025",
        Description:
          "Managed a rolling forecast for a $42 million purchasing budget. Traced a two-point drop in frozen food margins to partial truckloads. Buyers combined deliveries on three routes and saved $96,000 in annual freight costs.",
      },
      {
        "Job title": "Cost Analyst",
        Company: "Marin Distribution",
        "Start date": "Aug 2020",
        "End date": "Dec 2022",
        Description:
          "Reconciled supplier rebates across 14 warehouses. Built a monthly exception report that flagged missing credits before close and helped the team recover $38,000 in its first year. Trained each warehouse lead to resolve discrepancies against the original contract.",
      },
    ],
    education: {
      School: "McGill University",
      Degree: "Bachelor of Commerce in Finance",
      "Year or period": "2020",
    },
    skills: ["Financial modeling", "Forecasting", "Variance analysis", "Excel", "Power BI", "SQL"],
    project: {
      "Project name": "Market basket index",
      Description:
        "Tracked prices for 30 pantry staples at six local grocers. Published a monthly comparison that accounts for changes in package size and temporary discounts.",
    },
  },
  studio: {
    contact: {
      "Full name": "Sofia Reyes",
      Location: "Los Angeles, CA",
      Email: "sofia.reyes@example.com",
      Phone: "323 555 0164",
    },
    summary:
      "Art director with a background in editorial photography. I commission portraits and design print campaigns for arts organizations, with a particular interest in how performers tell their own stories.",
    experience: [
      {
        "Job title": "Art Director",
        Company: "Solano Arts",
        "Start date": "Feb 2021",
        "End date": "Sep 2025",
        Description:
          "Directed the visual identity for a summer concert series across 12 venues. Paired each musician with a local photographer and led a team of four designers through poster production, street banners and digital ticket releases.",
      },
      {
        "Job title": "Editorial Designer",
        Company: "Vista Quarterly",
        "Start date": "Jun 2017",
        "End date": "Jan 2021",
        Description:
          "Designed 14 magazine issues and commissioned illustrations for the culture section. Introduced a bilingual page grid that gave Spanish and English interviews equal space in print. Worked with the printer to reproduce archival photographs on uncoated paper.",
      },
    ],
    education: {
      School: "ArtCenter College of Design",
      Degree: "BFA in Graphic Design",
      "Year or period": "2017",
    },
    skills: ["Art direction", "Photography", "Typography", "InDesign", "Photoshop", "Print production"],
    project: {
      "Project name": "After the encore",
      Link: "https://example.com/sofia/encore",
      Description:
        "Photographed backstage crews at eight independent theaters. Edited their interviews into a handbound book and organized a traveling exhibition in the theater lobbies.",
    },
  },
  linear: {
    contact: {
      "Full name": "Minh Nguyễn",
      Location: "Toronto, ON",
      Email: "minh.nguyen@example.com",
      Phone: "416 555 0182",
    },
    summary:
      "Data scientist studying how weather and local events change the way people travel. I build forecasts that help transit planners decide where to add capacity before the morning rush.",
    experience: [
      {
        "Job title": "Data Scientist",
        Company: "Junction Mobility",
        "Start date": "May 2022",
        "End date": "Dec 2025",
        Description:
          "Built hourly demand forecasts for 320 bike stations. Tested predictions against an entire winter of unseen trips and reduced forecast error by 18%. Dispatchers used the forecasts to plan the first truck routes each morning.",
      },
      {
        "Job title": "Data Analyst",
        Company: "Lakeshore Transit",
        "Start date": "Sep 2019",
        "End date": "Apr 2022",
        Description:
          "Matched fare taps to vehicle locations across 26 routes. Identified recurring delays at three transfer stops and measured the effect of schedule changes on missed connections. A five-minute timetable adjustment gave 140 more riders a reliable connection each weekday.",
      },
    ],
    education: {
      School: "University of Toronto",
      Degree: "MSc in Statistics",
      "Year or period": "2019",
    },
    skills: ["Python", "SQL", "Time series", "Spatial analysis", "scikit-learn", "Tableau"],
    project: {
      "Project name": "Snow day routes",
      Description:
        "Compared public snow clearance records with bike trip counts. Published a map of corridors where cycling recovered fastest after heavy snowfall over five winters.",
    },
  },
  campus: {
    contact: {
      "Full name": "Maya Patel",
      Location: "Madison, WI",
      Email: "maya.patel@example.com",
      Phone: "608 555 0126",
    },
    summary:
      "Research assistant studying how street trees affect summer temperatures in schoolyards. My work combines field measurements with satellite imagery to identify where shade would make the biggest difference for students.",
    experience: [
      {
        "Job title": "Research Assistant",
        Company: "Urban Climate Lab",
        "Start date": "Sep 2023",
        "End date": "Aug 2025",
        Description:
          "Installed temperature sensors at 18 elementary schools and trained six students to check readings each week. Analyzed 42,000 observations in R and presented shade maps to district staff planning the next round of tree planting.",
      },
      {
        "Job title": "Field Technician",
        Company: "Yahara Watershed Alliance",
        "Start date": "May 2023",
        "End date": "Aug 2023",
        Description:
          "Surveyed stream banks at 36 sites and recorded canopy cover. Standardized photo labels and GPS coordinates so returning crews could repeat each survey at the same spot.",
      },
    ],
    education: {
      School: "University of Wisconsin–Madison",
      Degree: "BS in Environmental Sciences",
      "Year or period": "2023",
    },
    skills: ["R", "QGIS", "Remote sensing", "Field surveys", "Data visualization", "Scientific writing"],
    project: {
      "Project name": "Shade on the walk to school",
      Description:
        "Worked with parents to map shaded walking routes near four schools. Compared morning and afternoon shade on both sides of each street. Presented the results at a district planning meeting.",
    },
  },
  mono: {
    contact: {
      "Full name": "Alex Morgan",
      Location: "Portland, OR",
      Email: "alex.morgan@example.com",
      Phone: "503 555 0177",
    },
    summary:
      "Architect specializing in the reuse of public buildings. I work with librarians and neighborhood groups to adapt older spaces for new programs while keeping the details people recognize.",
    experience: [
      {
        "Job title": "Architect",
        Company: "Cedar Works",
        "Start date": "Mar 2021",
        "End date": "Oct 2025",
        Description:
          "Led the conversion of a former post office into a community library. Coordinated structural and lighting consultants through construction. Retained the original timber roof and fitted a 90-seat reading room beneath the existing skylights.",
      },
      {
        "Job title": "Architectural Designer",
        Company: "Fieldstone Office",
        "Start date": "Jul 2017",
        "End date": "Feb 2021",
        Description:
          "Prepared permit drawings for six housing renovations. Built full-scale window mockups with local fabricators to test daylight and privacy before the client approved the final details. Documented site changes during weekly visits and issued revised drawings to the general contractor.",
      },
    ],
    education: {
      School: "University of Oregon",
      Degree: "Master of Architecture",
      "Year or period": "2017",
    },
    skills: ["Revit", "Rhino", "AutoCAD", "Adaptive reuse", "Detailing", "Daylight analysis"],
    project: {
      "Project name": "Porch archive",
      Description:
        "Measured and drew 24 front porches in east Portland. Donated the drawings to a neighborhood repair workshop as a reference for homeowners restoring original woodwork.",
    },
  },
  sage: {
    contact: {
      "Full name": "Olivia Chen",
      Location: "Austin, TX",
      Email: "olivia.chen@example.com",
      Phone: "512 555 0153",
    },
    summary:
      "Project manager leading clinic openings and renovations. I work with care teams, contractors and equipment suppliers to schedule construction around appointments and keep essential services available to patients.",
    experience: [
      {
        "Job title": "Project Manager",
        Company: "Willow Health",
        "Start date": "Jun 2021",
        "End date": "Nov 2025",
        Description:
          "Managed a $3.8 million renovation across five outpatient clinics. Scheduled equipment moves over weekends and arranged temporary exam rooms with nursing leads. All five sites reopened on schedule without canceling a patient appointment.",
      },
      {
        "Job title": "Project Coordinator",
        Company: "Hill Country Medical",
        "Start date": "Aug 2018",
        "End date": "May 2021",
        Description:
          "Tracked purchase orders and delivery dates for three new clinics. Introduced a weekly review with suppliers that cut the average time to resolve missing equipment orders from nine days to four.",
      },
      {
        "Job title": "Operations Intern",
        Company: "Barton Family Care",
        "Start date": "May 2017",
        "End date": "Aug 2017",
        Description:
          "Mapped patient arrival times and adjusted front desk shifts to cover the Monday morning rush.",
      },
    ],
    education: {
      School: "University of Texas at Austin",
      Degree: "BBA in Management",
      "Year or period": "2018",
    },
    skills: ["Budgeting", "Scheduling", "Procurement", "Risk management", "Smartsheet", "Excel"],
    project: {
      "Project name": "Mobile clinic weekends",
      Description:
        "Coordinated volunteer shifts and supply deliveries for six rural health events. Created a packing checklist that two neighboring counties adopted for their own clinics.",
    },
  },
  prism: {
    contact: {
      "Full name": "Nina Flores",
      Location: "Portland, OR",
      Email: "nina.flores@example.com",
      Phone: "503 555 0148",
    },
    summary:
      "Illustrator drawing city life for magazines, public libraries and independent bookshops. I use ink, cut paper and digital color to make scenes that work on a postcard or a station wall.",
    experience: [
      {
        "Job title": "Editorial Illustrator",
        Company: "Lantern Press",
        "Start date": "Mar 2022",
        "End date": "Dec 2025",
        Description:
          "Illustrated a monthly column on Portland neighborhoods. Interviewed residents and sketched on site for 36 issues. Worked with the print team to test a two-color palette that kept street signs legible on recycled paper.",
      },
      {
        "Job title": "Junior Illustrator",
        Company: "Milk Glass Books",
        "Start date": "Sep 2019",
        "End date": "Feb 2022",
        Description:
          "Drew covers and endpapers for nine children's books. Planned page turns with authors and teachers, then tested pencil proofs with two reading groups. One book went into a second printing within six months.",
      },
    ],
    education: {
      School: "Pacific Northwest College of Art",
      Degree: "BFA in Illustration",
      "Year or period": "2019",
    },
    skills: ["Ink drawing", "Printmaking", "Procreate", "Illustrator", "InDesign", "Storyboarding"],
    project: {
      "Project name": "Night market field guide",
      Link: "https://example.com/night-market",
      Description:
        "Created an illustrated map for a summer market with 42 stalls. Vendors used the folded map to direct visitors to cooking demonstrations, live performances and the last bus home.",
    },
  },
  thesis: {
    contact: {
      "Full name": "Samuel Okafor",
      Location: "Boston, MA",
      Email: "samuel.okafor@example.com",
      Phone: "617 555 0144",
    },
    summary:
      "Economics lecturer studying how rising transport costs affect access to work. I teach introductory statistics and labor economics, and supervise undergraduate projects that use open city data.",
    experience: [
      {
        "Job title": "Lecturer in Economics",
        Company: "Fenway College",
        "Start date": "Aug 2022",
        "End date": "May 2026",
        Description:
          "Taught four courses each year to classes of 30 to 80 students. Replaced a final exam with a replication project in which students checked published claims against public data. Supervised twelve senior theses on local labor markets.",
      },
      {
        "Job title": "Teaching Fellow",
        Company: "Beacon School of Economics",
        "Start date": "Sep 2018",
        "End date": "Jun 2022",
        Description:
          "Led weekly statistics workshops and wrote practice problems using rental listings and travel surveys. Piloted a peer feedback exercise that helped students distinguish correlation from a causal effect in their final reports.",
      },
    ],
    education: {
      School: "Boston University",
      Degree: "PhD in Economics",
      "Year or period": "2022",
    },
    skills: ["Econometrics", "Causal inference", "R", "Stata", "LaTeX", "Course design"],
    project: {
      "Project name": "The commute after midnight",
      Description:
        "Combined late shift schedules with public bus timetables to estimate how many jobs were reachable after midnight. Shared the data and replication scripts with the regional planning council.",
    },
  },
  circuit: {
    contact: {
      "Full name": "Lê Minh An",
      Location: "Hà Nội, Vietnam",
      Email: "minhan@example.com",
      Phone: "024 555 0149",
    },
    summary:
      "Embedded systems engineer building low-power sensors for farms and cold storage facilities. I write firmware, design bench tests and work with field technicians to diagnose failures after installation.",
    experience: [
      {
        "Job title": "Firmware Engineer",
        Company: "Lantern Instruments",
        "Start date": "Apr 2021",
        "End date": "Oct 2025",
        Description:
          "Built firmware for a temperature logger used in 180 refrigerated trucks. Reduced idle current from 84 to 19 microamps by changing the sampling schedule. Added a recovery routine that retained readings through a battery swap.",
      },
      {
        "Job title": "Test Engineer",
        Company: "Lotus Controls",
        "Start date": "Jul 2018",
        "End date": "Mar 2021",
        Description:
          "Designed a fixture that verified 16 sensor boards in a single run. Automated calibration reports and cut the time to test a batch from three hours to 50 minutes. Trained four technicians to maintain the fixture.",
      },
    ],
    education: {
      School: "Hanoi University of Science and Technology",
      Degree: "BEng in Electronics and Telecommunications",
      "Year or period": "2018",
    },
    skills: ["C", "C++", "FreeRTOS", "STM32", "SPI", "Oscilloscope testing", "Python"],
    project: {
      "Project name": "Water level recorder",
      Description:
        "Designed a solar powered gauge for a community garden. Logged reservoir levels every ten minutes for a dry season and documented assembly and calibration for volunteers.",
    },
  },
  ledger: {
    contact: {
      "Full name": "Jordan Ellis",
      Location: "Chicago, IL",
      Email: "jordan.ellis@example.com",
      Phone: "312 555 0128",
    },
    summary:
      "Operations analyst tracking stock levels and supplier performance for neighborhood grocery stores. I help buyers spot shortages before they reach the shelf and plan deliveries around small stockrooms.",
    experience: [
      {
        "Job title": "Operations Analyst",
        Company: "Lake Street Grocers",
        "Start date": "Feb 2023",
        "End date": "Dec 2025",
        Description:
          "Compared orders with receipt records for 22 stores. Found that a weekend delivery cutoff accounted for a third of produce shortages. Changed the order schedule with six suppliers and reduced missed deliveries by 18 percent in one quarter.",
      },
      {
        "Job title": "Inventory Coordinator",
        Company: "North Pier Foods",
        "Start date": "Aug 2019",
        "End date": "Jan 2023",
        Description:
          "Reconciled warehouse counts with store transfers and prepared weekly reports for buyers. Worked with floor managers to test barcode labels in freezer rooms. The new labels cut manual corrections from 90 to 24 per week.",
      },
    ],
    education: {
      School: "University of Illinois Chicago",
      Degree: "BS in Supply Chain Management",
      "Year or period": "2019",
    },
    skills: ["Inventory planning", "Demand forecasting", "Excel", "SQL", "Power BI", "Tableau"],
    project: {
      "Project name": "Food pantry deliveries",
      Description:
        "Matched donation pickups to volunteer availability for four food pantries. Built a shared calendar and tracked waiting times to help drivers plan a second collection before closing.",
    },
  },
  gazette: {
    contact: {
      "Full name": "Helena Costa",
      Location: "Providence, RI",
      Email: "helena.costa@example.com",
      Phone: "401 555 0137",
    },
    summary:
      "Public historian researching migration and working life in coastal cities. I use oral histories, port registers and family photographs to tell stories in exhibitions, classrooms and neighborhood walking tours.",
    experience: [
      {
        "Job title": "Public Historian",
        Company: "Harbor History Center",
        "Start date": "Jan 2021",
        "End date": "Nov 2025",
        Description:
          "Curated a traveling exhibition on the garment trade using photographs and letters from 28 families. Recorded short audio guides with retired mill workers in English and Portuguese. The exhibition traveled to six libraries and welcomed 8,400 visitors.",
      },
      {
        "Job title": "Research Associate",
        Company: "Elm Street Museum",
        "Start date": "Oct 2017",
        "End date": "Dec 2020",
        Description:
          "Cataloged 1,200 photographs of waterfront businesses and identified street addresses by matching storefronts to fire insurance maps. Wrote object labels and prepared teaching materials for a local history program serving 14 schools.",
      },
    ],
    education: {
      School: "Brown University",
      Degree: "MA in Public Humanities",
      "Year or period": "2017",
    },
    skills: ["Oral history", "Archival research", "Exhibition writing", "Omeka", "Portuguese"],
    project: {
      "Project name": "Letters from the dock",
      Description:
        "Edited a digital collection of letters exchanged by merchant sailors and their families between 1910 and 1935. Published searchable transcripts beside each scan with permission from contributors.",
    },
  },
  moss: {
    contact: {
      "Full name": "Elena Reyes",
      Location: "Sacramento, CA",
      Email: "elena.reyes@example.com",
      Phone: "916 555 0132",
    },
    summary:
      "Landscape designer creating shaded courtyards and school gardens in hot, dry climates. I plan planting schemes around water budgets and the time available to the people who will care for each site.",
    experience: [
      {
        "Job title": "Landscape Designer",
        Company: "Foothill Gardens",
        "Start date": "Mar 2022",
        "End date": "Sep 2025",
        Description:
          "Redesigned six elementary school yards with teachers and student garden clubs. Used shade studies to place new trees beside outdoor classrooms. Replaced lawn with native grasses and reduced water use by 31 percent across the sites.",
      },
      {
        "Job title": "Design Assistant",
        Company: "Riverbend Landscapes",
        "Start date": "Jun 2019",
        "End date": "Feb 2022",
        Description:
          "Surveyed residential gardens and prepared planting plans and material schedules. Tracked plant survival through two summers and worked with a nursery to replace species that struggled in compacted soil.",
      },
    ],
    education: {
      School: "University of California, Davis",
      Degree: "BS in Landscape Architecture",
      "Year or period": "2019",
    },
    skills: ["Planting design", "Irrigation", "AutoCAD", "SketchUp", "Site surveys", "Water budgets"],
    project: {
      "Project name": "A garden for pollinators",
      Link: "https://example.com/garden",
      Description:
        "Planned a public demonstration garden with a local library. Drew seasonal planting cards and led volunteer workdays to install paths, drip lines and 120 flowering plants.",
    },
  },
  signal: {
    contact: {
      "Full name": "Ravi Mehta",
      Location: "Denver, CO",
      Email: "ravi.mehta@example.com",
      Phone: "720 555 0168",
    },
    summary:
      "Cloud engineer keeping online ticket sales available during concerts and sports events. I work on capacity planning, release automation and practical recovery drills for small operations teams.",
    experience: [
      {
        "Job title": "Cloud Engineer",
        Company: "Front Row Tickets",
        "Start date": "May 2022",
        "End date": "Jan 2026",
        Description:
          "Rebuilt the ticket queue on managed container services and tested it with 30,000 simultaneous buyers. Introduced release checks that compared payment failures between versions. Cut average rollback time from 18 minutes to four during peak sales.",
      },
      {
        "Job title": "Infrastructure Engineer",
        Company: "Peakline Travel",
        "Start date": "Sep 2019",
        "End date": "Apr 2022",
        Description:
          "Moved 26 services to versioned infrastructure definitions. Wrote a cost report that identified idle test clusters and helped teams reduce monthly compute spending by 22 percent. Ran quarterly recovery exercises with customer support.",
      },
    ],
    education: {
      School: "Colorado State University",
      Degree: "BS in Computer Science",
      "Year or period": "2019",
    },
    skills: ["AWS", "Kubernetes", "Terraform", "Go", "Prometheus", "Grafana", "Linux"],
    project: {
      "Project name": "Community radio archive",
      Description:
        "Migrated interview recordings to low-cost object storage for a volunteer station. Added checksums and a monthly restore test so producers could verify archived programs before rebroadcast.",
    },
  },
  quill: {
    contact: {
      "Full name": "Isabel Martin",
      Location: "Ann Arbor, MI",
      Email: "isabel.martin@example.com",
      Phone: "734 555 0192",
    },
    summary:
      "Research librarian helping students work with rare books and digital collections. I teach archival methods and build finding aids that connect scattered records across regional libraries.",
    experience: [
      {
        "Job title": "Research Librarian",
        Company: "Maple College Library",
        "Start date": "Aug 2020",
        "End date": "Dec 2025",
        Description:
          "Taught 42 workshops each year on tracing sources and evaluating editions. Developed assignments with faculty in literature and urban studies. Students used the collection to build a public index of newspapers published in the county before 1900.",
      },
      {
        "Job title": "Collections Assistant",
        Company: "Huron County Archive",
        "Start date": "Jun 2017",
        "End date": "Jul 2020",
        Description:
          "Reviewed catalog entries for 3,600 maps and pamphlets. Reconciled place names with historical gazetteers and linked alternative spellings to a shared authority record. Answered reference questions and prepared fragile materials for classroom use.",
      },
    ],
    education: {
      School: "University of Michigan",
      Degree: "MS in Information",
      "Year or period": "2017",
    },
    skills: ["Cataloging", "Reference interviews", "MARC", "Dublin Core", "Zotero", "OpenRefine"],
    project: {
      "Project name": "Bookplates of the Midwest",
      Description:
        "Photographed and described 240 bookplates from donated volumes. Worked with a local bindery to identify makers and organized a reading room display about the history of book ownership.",
    },
  },
};

export function exampleCV(id: TemplateId): CV {
  const profile = profiles[id];
  return {
    Contact: [entry({ ...profile.contact })],
    Summary: [entry({ Summary: profile.summary })],
    Experience: profile.experience.map((job) => entry({ ...job })),
    Education: [entry({ ...profile.education })],
    Skills: profile.skills.map((Skill) => entry({ Skill })),
    Projects: [entry({ ...profile.project })],
  };
}
