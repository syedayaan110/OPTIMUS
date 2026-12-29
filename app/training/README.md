# A small intent classifier for OPTIMUS

The model picks a likely topic for a question. It has no permission to execute actions, approve a step or select a network destination. The individual notebook’s opt-in category learner is separate.

## Data and attribution

Derived from [Amazon MASSIVE 1.1](https://github.com/alexa/massive) by Jack FitzGerald and collaborators, copyright Amazon.com Inc. or affiliates. English content includes SLURP. See [citation details](MASSIVE-CITATION.md), [upstream notice](MASSIVE-NOTICE.md) and the [CC BY 4.0 licence](MASSIVE-LICENSE). Changes include locale selection, normalisation, duplicate removal, regrouping, training and 8-bit quantisation. The training script downloads the original public archive and checks SHA-256 before reading data. It ignores worker metadata. No personal notebook data is used.

## Reproduce

Use Python 3.12 and scikit-learn 1.8.0. Run from the app folder. The first command that reads the dataset downloads it if missing. Store the archive outside Git. The cross-runtime check uses a JDK, Node 22+ and the same org.json JAR as the backup tests.

```sh
python -m pip install scikit-learn==1.8.0
python training/train.py ../massive.tgz
python checks/evaluate.py ../massive.tgz
```

1. Read en-US, hi-IN and ur-PK. Preserve the source train, development and test partitions. Drop exact normalised text duplicates, keeping test before development before training.
2. Regroup requests into time, agenda, task creation, draft, research, weather and other. The fallback class contains unsupported commands. Normalisation uses Unicode NFKC and lowercase. Hash words and padded character trigrams into 32,768 binary features and L2-normalise.
3. Train a linear classifier using weighted stochastic gradient descent and logistic loss. Quantise coefficients and intercepts to signed bytes. The model has 229,383 bytes of weights. The wrapped Base64 asset is larger.
4. Compare with an always-other baseline. Report seven-class accuracy and macro F1 on retained, unique sentences. Independently replay test predictions through the actual Java and JavaScript engines.

| Split | English, Hindi and Urdu combined | Accuracy | Macro F1 |
|---|---:|---:|---:|
| Training | 33,494 | — | — |
| Development | 5,994 | 89.14% | 0.874 |
| Test | 8,853 | 89.27% | 0.867 |

The test baseline was 58.21%. The packaged implementations both produced 7,903 correct classifications and agreed on every test example. See [full per-class metrics](results.json). English scored 89.23%, Hindi 89.03% and Urdu 89.56% on these inputs.

The data consists of text requests. Real speech recognition, Hinglish code-switching, noisy microphones, enterprise vocabulary, open conversation and multi-step completion need separate tests. Semantically similar templates can remain across partitions. Do not tune on this test set before reporting new results. Qwen is a separate pretrained generative model. No language model fine-tuning occurred.
