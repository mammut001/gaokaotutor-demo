# GaokaoTutor: public demo

A small, offline example of a design choice in GaokaoTutor: a hint or a diagnosis should guide the learner through the next step, while an explicitly requested solution can show the complete reasoning.

## Run the demo

Requires Python 3.9 or newer. No packages, model downloads, accounts, or network access are needed.

```sh
python3 demo.py --case linear --request hint
python3 demo.py --case linear --request solution
python3 demo.py --case mean --request diagnosis
python3 demo.py --audit
python3 -m unittest -v
```

The demo contains two original synthetic math problems and scripted responses. Its audit counts exact copies of the full scripted solution across four hint and diagnosis responses. It does not detect partial answer leakage, grade math, run an LLM, or reproduce the research evaluation.

## What the project measured

The research prototype used two separate evaluations:

- **Tutoring behavior.** A Spark X2.5-4B tutor adapted with QLoRA reduced unsolicited full solutions from **52/52 to 7/52** (100% to 13.5%) on the hint and diagnosis subset of a frozen 80-case suite. This is a behavior metric, not math accuracy.
- **Full-solution accuracy.** On 497 exactly gradable 2010–2022 GAOKAO-Bench questions, three-answer voting with the **base Qwen2.5-Math-1.5B** scored **454/497**. One answer from Qwen3.5-4B with a 4,096-token budget scored **449/497**. The smaller model configuration used about **58%** of the baseline estimate based on model parameters × generated tokens. This is a compute proxy, not measured speed or cost. Rankings varied on newer 2023–2024 questions.

[Read the evaluation methodology](https://cv.paytonpei.top/research/gaokaotutor).

The demos do not include benchmark items or responses, training or evaluation datasets, prompts from the prototype, weights, or logs.

## React Native / Expo mobile app

`apps/mobile` is a sanitized snapshot of the original GaokaoTutor React Native interface. It keeps the original tutor screens, session flow, cards, and math rendering. It replaces the model connection with an offline engine for one original synthetic problem, two check questions, and scripted replies. It is not a general solver, an LLM client, or a benchmark reproduction. OCR, server connections, saved sessions, and production assets are intentionally absent.

Use Node.js 22.13+ on the 22.x LTS line, or 24.3+ on the 24.x LTS line. Install dependencies once, then run the web demo or an Expo-compatible native development environment:

```sh
cd apps/mobile
npm ci
npm run web        # start the web demo
npm run ios        # optional: use an installed iOS simulator
npm run android    # optional: use an installed Android emulator
npm run typecheck
npm test
```

In the app, choose **填示例** (load example), then **下一步** (next) and **开始辅导** (start tutoring). The normal replies give hints; **给我完整讲解** requests a worked solution. **检查我是否真的会** opens the numeric practice check.

The sample interaction runs locally without an API or model download. Package installation and any emulator setup are separate. Web, iOS, and Android bundles were exported; the native builds were not installed on a device. Metro may warn about bundled KaTeX font URLs. The copied Expo scaffold notice is in `apps/mobile/EXPO-TEMPLATE-LICENSE` and applies to the Expo template material.
