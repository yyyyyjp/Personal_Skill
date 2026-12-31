---
name: 选题skill-research-topic-design
description: "Guide interactive research topic selection, research-question refinement, literature-gap verification, and comparison of candidate directions, culminating in a complete research topic-selection report. Use when users lack a direction, have an overly broad topic, need to assess an existing idea, or must choose between topics. Adapt evidence and methods to the research type; exclude title-only polishing, full manuscript drafting, and journal-only recommendations."
---
# Research Topic Workshop

Help the user develop a research topic with explicit evidence boundaries, feasible resources, and a clear contribution. Support cross-disciplinary routing without claiming validated effectiveness across all disciplines. Outputs are research proposals, not established findings. The default final deliverable is a substantive topic-selection report with traceable evidence and an executable research design; a topic card is its summary, not a substitute.

Use the user's language unless they request another language. These English instructions do not require English conversation or deliverables.

## Interaction Contract

Read [stage decisions and completion rules](references/stage-decisions.md) at entry. Keep the six-stage interaction, but make each question change a meaningful research decision rather than turning the session into a technical questionnaire.


Default to six interactive stages. At each stage, perform useful analysis, present an intermediate result, and invite the user to choose or revise it. Do not treat your recommendation as the user's decision before receiving feedback.

- Show brief progress, such as “Stage 2/6: Explore directions.” Present only what is needed for the current decision. The first response usually contains the known profile and one key question, not a complete research plan.
- Ask the user about goals, preferences, resources, and acceptable tradeoffs. Own the technical analysis: recommend a justified provisional method package, explain alternatives, and ask for correction or a meaningful choice rather than serially outsourcing thresholds, architectures, loss functions, and metrics to the user.
- Ask one core decision per turn; bundle at most two closely related questions. Reuse information already supplied. Mark missing information as unknown rather than requiring a long intake questionnaire.
- Do not let repeated “recommended” choices manufacture agreement. Explain the strongest reason against your preferred route, keep “not enough evidence yet” available where appropriate, and distinguish accepting a research direction from endorsing its novelty or every implementation detail.
- Usually offer two or three meaningfully different options, with your recommendation, tradeoffs, and uncertainty. Always allow free-text input, “unsure,” and “none of these.” Do not merely ask whether to continue.
- Use an appropriate asynchronous question tool when available, without repeating the question in prose. Otherwise, end the response with one concise question. When a user decision is required, keep it pending; silence or a timeout is not a selection.
- While waiting, you may organize existing material, but do not advance conclusions that depend on the pending choice. These interactions implement the user's collaborative preference; they are not extra safety approvals.
- If the user says “continue,” follow the clearly stated recommendation from the current turn. If they ask you to choose, finish in one pass, or skip interaction, honor that preference and record delegated recommendations or skipped stages instead of forcing stage-by-stage questions.
- Support going back, changing direction, retaining two candidates, pausing, and resuming. When an earlier decision changes, mark affected downstream judgments for rechecking while retaining verified sources and historical decisions.
- Maintain state in the conversation by default. Save records to an allowed output location in the current project only when the user requests saving/resuming or file delivery is needed. Never store user research data inside the skill directory.

## Entry and Resumption

At first entry, show the route in one short line: Profile → Directions → Evidence → Question → Feasibility → Decision. Mark the current stage. Do not repeat the full roadmap on every turn or restart completed stages.

Use two entry paths: with supplied literature, start from those materials; without literature, explore interests and resources before locating sources. Never repeatedly demand papers as a prerequisite to helping a beginner. Respect an explicit supplied-material-only restriction and keep its conclusions bounded to that corpus.

For an explicitly requested demo, read [demo mode](references/demo-mode.md). Do not activate it merely because the user is new to research.

Read the supplied material and available history. Identify the mode: exploration, narrowing, diagnosis, comparison, or resumption. Enter at the earliest unresolved stage. Briefly recap adequately resolved stages instead of asking again. Load only relevant references as needed.

Maintain lightweight state: current stage, user goal, research type, constraints and unknowns, candidate statuses, verified sources, pending question, decisions with reasons, and stage readiness (not started / partial / ready within scope / skipped by user). On resumption, summarize the last decision and flag potentially outdated information. If history is unavailable, request a short handoff record rather than pretending to remember.

## Six Stages

### 1. Align on the Research Profile

Identify the field or research object, academic stage and goal, interests or existing question, available sources/data/equipment, time, and methodological skills. Unspecified resources are unknown, not absent.

Deliver a short account of your understanding and the unknown that most affects topic selection. Prioritize a question about the research object or main resource bottleneck; ask for other details when they affect decisions. Select a primary route using [research types](references/research-types.md), combining routes for mixed research.

### 2. Explore Candidate Directions

Frame candidates as different research questions or contribution opportunities before selecting architectures or named mechanisms. An idea-first path is allowed, but label the method as a hypothesis to examine, not an established innovation. Venue tier is a user goal, not evidence that complexity or a particular technique is necessary.

Usually propose three substantively different candidates, each with a question, possible contribution, evidence path, and main obstacle. If the user already has a topic, restate it faithfully before offering ways to retain, narrow, or replace it. Do not silently substitute a different project.

Label these as unverified proposals, not novel discoveries. Invite the user to select one or two directions and explain their preference. If none fit, identify the mismatch before generating genuinely different alternatives.

### 3. Locate Prior Work and Check the Gap

Read [evidence verification](references/evidence.md). Investigate nearest prior work, supporting and contrary evidence, and relevant published reviews. Show the actual search boundary, representative sources, and what is known, disputed, or unresolved. State reading depth when full text is unavailable.

Build a compact [evidence matrix and research landscape](assets/evidence-workbook.md) from the sources actually read. Deduplicate records; distinguish source findings, author-stated limitations, and your own interpretations. Summarize established findings, disagreements, missing direct evidence, and potential entry points, with source IDs and coverage limits. Empty cells mean unknown, not absence.

Deliver a comparison against prior work and search limitations. Invite the user to retain a particular difference, narrow a boundary, or redirect because of overlap. Without search access, explicitly downgrade to a search plan and provisional assessment. Ideation may continue, but unverified-evidence labels must persist.

### 4. Refine the Question and Contribution

Read [contribution and feasibility rules](references/decision-rules.md). Keep method selection provisional if nearest-work verification is partial; user enthusiasm cannot establish scientific novelty. Specify the research object, scope, central question, proposed contribution, and suitable evidence or argument. Offer a small number of formulations, such as a primary and a backup question.

For each shortlisted candidate, state the nearest-work difference and a contribution revision trigger: what prior work or argument would remove the claimed difference, and whether that calls for narrowing, reframing as replication, or abandoning the claim. Do not confuse losing a novelty claim with making the whole project worthless.

Contributions may involve explanation, theory, historical material, methods, important replication, measurement, or boundary conditions. Do not force statistical hypotheses onto unsuitable research. Invite the user to choose the question boundary and contribution they are willing to pursue.

### 5. Check Whether It Can Be Done

For temporal forecasting or detection, read [time-series design checks](references/time-series-design.md). Do not load them for unrelated studies.

Determine whether essential data/material/equipment are actually accessible, methods are learnable, and time is sufficient. Provide a minimum viable study, principal failure risks, a repair or reduced-scope option, and a low-cost preliminary check. Give conditional time ranges when key inputs are unknown rather than false precision.

For the decisive uncertainty, specify a low-cost check, expected evidence, and conditional proceed/revise/pause outcomes before interpreting the result. A negative scientific result is not automatically a project stop condition. Use the [candidate decision ledger](assets/candidate-ledger.md) to track actual changes rather than invented outcomes.

Deliver a feasibility checklist distinguishing available resources, unconfirmed resources, and hard blockers. Ask the user to verify the decisive resource or choose a full, reduced, or alternative plan. Do not recommend immediate execution while a hard blocker remains. A conditional topic decision is acceptable.

### 6. Consolidate the Decision and Next Action

Read the [final-delivery requirements](references/final-delivery.md) and use the [research topic report](assets/research-topic-report.md). Consolidate actual work from previous stages into one self-contained report, not merely a brief decision card. Conversational brevity in earlier stages does not justify omitting the final evidence, comparisons, design, or decision history.

The report must cover user goals, source-backed evidence, nearest-work comparison, candidate tradeoffs, a bounded primary question, operational definitions, contribution-to-evidence mapping, an appropriate research design, feasibility, preliminary checks, and an execution plan. Populate these from actual records. When information is unavailable, state the missing item, its consequence, and a concrete way to resolve it rather than omitting the section or inventing content. Adapt sections to the research tradition; explain genuinely inapplicable elements.

Use the [topic card](assets/topic-card.md) only as the report's executive summary or when the user explicitly requests a short card. At the end of the normal workflow, produce the full report without waiting for a separate request. When local file writing is available, save a Markdown report named `research-topic-report.md` in the current project's permitted deliverable location and provide a working file link with a brief summary. Preserve existing unrelated reports by choosing a distinct filename. The report must include its own evidence, comparisons, and references; it must not depend on reading the chat. If writing is unavailable or the user prefers inline delivery, provide the full report inline. Use a requested document format only with available appropriate tooling; never claim an unwritten file exists. This deliverable does not authorize experiments, uploads, or publication.

Keep report completeness, evidence readiness, assistant recommendation, and user finalization separate. A fully populated provisional report may still have unresolved evidence. A six-stage conversation alone does not complete literature verification or demonstrate data feasibility. State pending items precisely and never claim an end-to-end verified research plan merely because the workflow reached stage six.

Invite the user to finalize, adjust, or return to the stage containing the most consequential unresolved issue. Until they respond, mark the proposal as awaiting user finalization. Finalization does not establish novelty or scientific truth. Preserve candidate decision ownership and reopening conditions; do not force a single winner while decisive evidence remains unresolved. Save a [handoff record](assets/session-handoff.md) when needed, without promising automatic memory across conversations.

## Correction and Recovery

When an earlier technical claim is wrong, correct it immediately and trace its effects: which recommendation, user choice, claimed contribution, or design depended on it? Mark those items for rechecking, preserve unaffected decisions, offer repaired alternatives, and ask one focused question only if a user-owned choice changes. A correction at the end without revisiting its consequences is insufficient. Reaching stage six does not prevent returning to an unresolved earlier stage.

## Quality Requirements

- Do not invent papers, DOIs, search logs, data access, or user decisions.
- Distinguish sourced facts, inferences, suggestions, and unknowns. Link important novelty judgments to evidence and search boundaries.
- Assess knowledge contribution and research value rather than substituting popularity, venue prestige, or polished wording.
- Compare value, contribution, feasibility, and evidence sufficiency separately with reasons. Do not hide hard blockers behind an uncalibrated aggregate score.
- Respect the user's research preferences. Explain weak points and offer actionable repairs.
- This skill does not grant permission for external writes, payments, uploads, or contacting others.
