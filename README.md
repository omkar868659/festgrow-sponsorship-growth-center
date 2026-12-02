# FESTGROW — Sponsorship Growth Center

A sponsorship growth management platform built for **Challenge B: Sponsorship Growth** using the historical CampusFest 2025 dataset.

FESTGROW brings sponsorship analytics, sponsor management, campaign tracking, opportunity management, task execution, and an AI Growth Analyst into one application.

> **Demo URL:** https://festgrow-sponsorship-growth-center-cqdgsd4rq.vercel.app/

---

## 1. Problem Statement

Sponsorship teams need to manage a complete growth process: identify potential sponsors, qualify brands, conduct outreach, manage campaigns, track opportunities, secure partnerships, and coordinate team execution.

FESTGROW provides a centralized workspace to monitor this process and use historical business data to support decisions.

The product aims to help a sponsorship team:

- Understand performance against sponsorship targets.
- Manage brands and sponsor contacts.
- Track outreach campaigns and interactions.
- Monitor opportunities through pipeline stages.
- Record proposed and confirmed sponsorship values.
- Coordinate tasks and follow-up actions.
- Ask questions about business performance using an embedded AI analyst.

## 2. Product Features

| Module | Purpose |
|---|---|
| Overview | Business KPIs, targets, pipeline and activity summary |
| Sponsors | Brand directory, qualification status and sponsor details |
| Campaigns | Campaign creation, editing and performance tracking |
| Opportunities | Sponsorship pipeline, stage changes and opportunity history |
| Tasks | Team task creation, status and due-date management |
| Analytics | Sponsorship performance and campaign analysis |
| AI Growth Analyst | Business questions, follow-ups and recommendations |

### Complete AI-to-execution workflow

FESTGROW demonstrates a workflow in which a user:

1. Reviews sponsorship performance in the dashboard.
2. Asks the AI Analyst a business question.
3. Asks follow-up questions in the same conversation.
4. Tests a question that the available data cannot answer.
5. Requests an actionable recommendation.
6. Reviews and approves a recommendation.
7. Creates a task from the recommendation.
8. Verifies that the task persists in the Tasks module after refreshing.

The AI does not create a task merely by generating a recommendation. User confirmation is required before the task is inserted into Supabase.

## 3. Technology Stack

| Technology | Purpose |
|---|---|
| Next.js | Application framework and routing |
| React | User interface |
| TypeScript | Type-safe development |
| Tailwind CSS | Styling and responsive layouts |
| Supabase | PostgreSQL database and public read-only data access |
| Recharts | Charts and analytics |
| Lucide React | Icons |
| Google Gemini 2.5 Flash | AI Growth Analyst |
| `@google/genai` | Gemini API integration |
| Git | Version control |

Development environment: Windows and Visual Studio Code.

## 4. Architecture

FESTGROW uses a Next.js application connected to Supabase. The AI Analyst sends questions and business context to a Next.js API route, which communicates with Google Gemini.

**High-level flow:**

```text
User
  |
  v
FESTGROW — Next.js Application
  |
  +--> Overview Dashboard
  +--> Sponsors
  +--> Campaigns
  +--> Opportunities
  +--> Tasks
  +--> Analytics
  +--> AI Growth Analyst
           |
           v
       Next.js API
           |
           v
     Google Gemini 2.5 Flash

Application Modules
  |
  v
Supabase
  |
  +--> PostgreSQL Tables
  +--> Authentication
  +--> Dashboard Metrics View
```

The Supabase client is used by application modules to read and update business records. The Gemini API key is configured on the server and should never be exposed in frontend code.

## 5. Database Overview

The application uses Supabase PostgreSQL.

### Original operational tables

| Table | Purpose |
|---|---|
| `events` | Event details, dates, currency and timezone |
| `targets` | Qualification and partnership targets |
| `brands` | Sponsor/brand directory |
| `sponsor_contacts` | Sponsor contact information |
| `sponsor_campaigns` | Sponsorship and outreach campaigns |
| `sponsor_interactions` | Outreach, replies, meetings and other interaction events |
| `brand_qualification` | Historical brand qualification records |
| `partner_opportunities` | Sponsorship opportunities |
| `opportunity_history` | Historical opportunity stages and values |
| `sponsor_activations` | Recorded sponsor activations |

### Additional application table

| Table | Purpose |
|---|---|
| `tasks` | Team task management |

A SQL view named `dashboard_metrics` calculates dashboard KPIs using the latest applicable qualification, opportunity and target records.

Database preparation included primary and foreign keys, duplicate cleanup and row-level security. Public read-only access is configured with the SQL script described in the deployment section.

## 6. Dataset and Data Sources

### Primary source

The primary source is the provided **Challenge B: Sponsorship Growth — CampusFest 2025 historical dataset**.

The historical event dates are:

- 12 April 2025
- 13 April 2025

The historical data period is 15 January 2025 to 20 April 2025.

- Currency: INR
- Timezone: Asia/Kolkata

### Dataset scale

| Dataset | Original records |
|---|---:|
| Brands | 180 |
| Sponsor contacts | 270 |
| Campaigns | 6 |
| Interactions | 953 |
| Qualification history | 434 |
| Opportunities | 58 |
| Opportunity history | 230 |
| Activations | 3 |

Exact duplicate records were removed during database preparation. The final cleaned counts include:

- 950 sponsor interaction records.
- 433 qualification history records.
- 228 opportunity history records.

The application currently contains 181 brands because one additional sponsor was added through the application during testing.

The application should distinguish original source records from subsequent user-created records.

## 7. Business Metrics and Calculations

The following figures are an observed dashboard snapshot. They can change if the underlying business records are updated.

| Metric | Observed value |
|---|---:|
| Brands in database | 181 |
| Qualified brands | 60 |
| Qualified-brand target | 55 |
| Qualification target completion | 109.1% |
| Total opportunities | 58 |
| Confirmed partnerships | 24 |
| Confirmed partnership target | 28 |
| Partnership target completion | 85.7% |
| Proposed pipeline value | ₹45,40,000 |
| Confirmed partnership value | ₹22,40,000 |
| Outreach sent events | 322 |
| Replies recorded | 131 |
| Meetings held | 60 |

### Target completion

The dashboard calculates target completion as:

```text
Qualified-brand completion =
(60 / 55) × 100
= 109.1%
```

```text
Partnership completion =
(24 / 28) × 100
= 85.7%
```

The remaining partnership gap is:

```text
28 - 24 = 4 partnerships
```

### Opportunity history calculation

Opportunity stages and values are historical. The dashboard selects the latest record for each opportunity using:

1. `opportunity_id`
2. `effective_at` in descending order
3. `history_id` in descending order to break ties

The proposed pipeline is the sum of the latest `proposed_value_inr` records across opportunities.

The confirmed partnership value is the sum of `confirmed_value_inr` for opportunities whose latest stage is `partner_confirmed`.

This avoids summing every historical update and double-counting the same opportunity.

### Verified opportunity breakdown

| Latest stage | Opportunities | Proposed value |
|---|---:|---:|
| Partner confirmed | 24 | ₹22,40,000 |
| Negotiating | 8 | ₹7,20,000 |
| Lost | 7 | ₹7,80,000 |
| Contacted | 6 | ₹2,40,000 |
| Proposal sent | 6 | ₹3,30,000 |
| Prospecting | 6 | ₹1,50,000 |
| Withdrawn | 1 | ₹80,000 |
| **Total** | **58** | **₹45,40,000** |

Active proposed pipeline is calculated using negotiating, proposal-sent, contacted and prospecting stages:

```text
₹7,20,000
+ ₹3,30,000
+ ₹2,40,000
+ ₹1,50,000
= ₹14,40,000
```

Lost and withdrawn opportunities total ₹8,60,000 in proposed value. These are not active opportunities.

### Campaign observations

The historical campaign summaries include:

| Campaign | Brands contacted | Outreach events | Replies | Meetings |
|---|---:|---:|---:|---:|
| Brand Discovery Email | 91 | 224 | 38 | 7 |
| Warm Partner Introductions | 8 | 0 | 9 | 8 |
| Brand Leader LinkedIn | 37 | 54 | 33 | 10 |
| Partner Interest Form | 17 | 0 | 18 | 13 |
| Creator Network Referrals | 19 | 0 | 21 | 15 |
| Past Conversation Revival | 20 | 44 | 12 | 7 |

Creator Network Referrals recorded the highest number of meetings (15). Partner Interest Form recorded 13 meetings from 17 brands contacted.

These observations can inform growth experiments, but do not establish that a particular campaign caused higher sponsorship conversion.

## 8. Assumptions and Prioritisation Framework

### Data-backed facts

- The current dashboard records 60 qualified brands against a target of 55.
- It records 24 confirmed partnerships against a target of 28.
- Eight opportunities are in negotiating.
- Six opportunities are in proposal sent.
- Six opportunities are in contacted.
- Six opportunities are in prospecting.
- Seven opportunities are lost and one is withdrawn.

### Strategic interpretation

The most advanced active stages—negotiating and proposal sent—are reasonable initial priorities for follow-up because they have progressed further through the pipeline.

This is a prioritisation hypothesis, not a measured conversion-probability model.

### Prioritisation approach

The product's recommendations use the following practical considerations:

1. **Proximity to conversion:** Prioritise advanced active opportunity stages.
2. **Business relevance:** Focus on actions that could help close the four-partnership gap.
3. **Evidence:** Use recorded opportunity stages, values and interaction data.
4. **Execution:** Convert approved recommendations into trackable tasks.
5. **Uncertainty:** State when the available data does not support a reliable conclusion.

No probability score or guaranteed close date should be invented where the source data does not provide one.

## 9. AI Growth Analyst

The AI Analyst uses Google Gemini 2.5 Flash and business context retrieved from Supabase.

It is intended to support:

- Questions about sponsorship performance.
- Follow-up questions using conversation history.
- Opportunity and campaign analysis.
- Data-supported recommendations.
- Explicit acknowledgement of missing information.
- Recommendation approval and task creation.

### Handling uncertainty

The AI should distinguish:

- Recorded facts from the dataset.
- Interpretations based on recorded facts.
- Assumptions and hypotheses.
- Information that is unavailable.

For example, when asked how much sponsorship money has actually been received, the AI should explain that the dataset contains proposed and confirmed sponsorship values but does not include a payment ledger.

### Recommendation-to-task process

Recommendations can be presented with a priority and suggested deadline.

The user must approve a recommendation before the application inserts the corresponding task into Supabase.

The task can then be managed through the Tasks module.

## 10. Local Setup Instructions

### Prerequisites

- Node.js and npm.
- Git.
- Visual Studio Code.
- A Supabase project with the required schema and data.
- A Google Gemini API key.

### Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd risa-growth-center
```

### Install dependencies

```bash
npm install
```

### Configure environment variables

Create a `.env.local` file in the project root.

Add the following variable names with your own credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GEMINI_API_KEY=your_gemini_api_key
```

Do not commit `.env.local` to GitHub.

Never expose the Gemini API key in client-side code or public documentation.

### Start the development server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### Production build check

```bash
npm run build
```

The build should complete successfully before deployment.

## Deployment

**Live application:** https://festgrow-sponsorship-growth-center-cqdgsd4rq.vercel.app/

**GitHub repository:** https://github.com/omkar868659/festgrow-sponsorship-growth-center

FESTGROW is deployed on Vercel and connected to GitHub.

### Deployment architecture
- **Hosting:** Vercel
- **Source control:** GitHub
- **Database and public data access:** Supabase
- **AI service:** Google Gemini 2.5 Flash

### Environment variables

Configure the following variables in Vercel Project Settings:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `GEMINI_API_KEY`

Never commit `.env.local` or expose the Gemini API key.

### Public read-only access

The application can be browsed without signing in. To allow anonymous visitors
to load database-backed pages, run [`scripts/public-read-only.sql`](./scripts/public-read-only.sql)
in the Supabase SQL Editor. This enables anonymous reads of the sponsorship
tables and dashboard metrics, including sponsor contact names, email addresses,
and phone numbers. It also removes table write privileges from anonymous and
authenticated users; the application is intended to be read-only.

AI Analyst conversations remain private and are not exposed by this policy.
For anonymous visitors, AI conversations are temporary and are not saved.

### Updating the application

Future changes can be made locally and pushed to the GitHub `master` branch. Vercel automatically builds and deploys updates from the connected repository.

## 12. Known Limitations

1. The supplied dataset represents historical CampusFest 2025 activity, not live current sponsorship activity.
2. The dataset does not contain a payment ledger. Actual cash received cannot be calculated.
3. Proposed sponsorship value is not cash collected or guaranteed revenue.
4. Confirmed partnership value is not necessarily cash received.
5. Interaction records represent events, not necessarily unique brands or contacts.
6. Historical qualification and opportunity records must be interpreted using the latest valid record.
7. Campaign observations do not prove causation.
8. Recorded sponsor activations do not prove incremental attendee impact.
9. The data does not provide reliable opportunity close probabilities or guaranteed signing dates.
10. The AI may produce an interpretation that requires human verification, especially when historical records are used to make recommendations.
11. The AI's aggregate opportunity calculations may differ from the authoritative dashboard calculation; the dashboard SQL view should be used as the reference for aggregate metrics.


## 13. Future Improvements

Potential improvements include:

- Stronger opportunity-level AI evidence and calculations.
- More detailed task ownership and execution tracking.
- Improved opportunity forecasting when suitable source data becomes available.
- Better campaign conversion measurement.
- More comprehensive validation of AI-generated recommendations.


These are potential improvements, not claims of existing functionality.

## 14. Tools Used

- Visual Studio Code
- Next.js
- React
- TypeScript
- Tailwind CSS
- Supabase
- PostgreSQL
- Recharts
- Lucide React
- Google Gemini 2.5 Flash
- Git
- Vercel (planned deployment platform)

---

**FESTGROW — Sponsorship Growth Center**

A unified workspace for sponsorship analytics, pipeline management, team execution and AI-assisted growth decisions.