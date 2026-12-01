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

This repository contains only the synthetic demonstration. It does not contain benchmark items or responses, training or evaluation datasets, prompts from the prototype, weights, or logs.
