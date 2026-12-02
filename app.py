from flask import Flask, render_template, request, jsonify
import nltk
import re
import os
from nltk.sentiment import SentimentIntensityAnalyzer

# Flask configuration for Vercel public folder
app = Flask(__name__, static_folder="public", static_url_path="")

# NLTK configuration for Vercel writable storage
NLTK_DATA_DIR = "/tmp/nltk_data"
os.makedirs(NLTK_DATA_DIR, exist_ok=True)
nltk.data.path.insert(0, NLTK_DATA_DIR)

nltk.download(
    "vader_lexicon",
    download_dir=NLTK_DATA_DIR,
    quiet=True
)

analyzer = SentimentIntensityAnalyzer()

# Custom sentiment vocabulary
analyzer.lexicon.update({
    "disaster": -4.0,
    "disappointing": -3.0,
    "terrible": -3.5,
    "horrible": -3.5,
    "excellent": 3.5,
    "fantastic": 3.5,
    "superb": 3.5,
    "amazing": 3.5,
    "okay": 0.0,
    "poor": -2.5
})


def predict_sentiment(review):

    scores = analyzer.polarity_scores(review)
    text = review.lower()

    neutral_phrases = [
        "neither good nor bad",
        "nothing special",
        "product is okay",
        "product is ok",
        "just average"
    ]

    negative_phrases = [
        "not good",
        "not worth",
        "poor quality",
        "terribly slow",
        "very slow",
        "extremely slow",
        "regret buying",
        "regret spending",
        "waste of money",
        "not satisfied"
    ]

    negative_words = [
        "disaster", "terrible", "horrible",
        "pathetic", "worthless", "useless",
        "slow", "regret"
    ]

    if any(p in text for p in neutral_phrases):
        result = "Neutral"

    elif any(p in text for p in negative_phrases):
        result = "Negative"

    elif any(word in text.split() for word in negative_words):
        result = "Negative"

    elif scores["compound"] >= 0.25:
        result = "Positive"

    elif scores["compound"] <= -0.25:
        result = "Negative"

    else:
        result = "Neutral"

    # Word-level analysis
    tokens = re.findall(r"\b[\w']+\b", review)

    word_analysis = []

    for token in tokens:

        value = analyzer.lexicon.get(token.lower(), 0)

        if value > 0:
            label = "Positive"
        elif value < 0:
            label = "Negative"
        else:
            label = "Neutral"

        word_analysis.append({
            "word": token,
            "value": round(value, 2),
            "label": label
        })

    return {
        "sentiment": result,
        "positive": round(scores["pos"] * 100, 1),
        "negative": round(scores["neg"] * 100, 1),
        "neutral": round(scores["neu"] * 100, 1),
        "compound": round(scores["compound"], 3),
        "tokens": word_analysis
    }


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/analyse", methods=["POST"])
def analyse():

    data = request.get_json(silent=True) or {}
    review = data.get("review", "").strip()

    if not review:
        return jsonify({"error": "Enter a review first"}), 400

    if len(review) > 1000:
        return jsonify({"error": "Review is too long"}), 400

    return jsonify(predict_sentiment(review))


if __name__ == "__main__":
    app.run(debug=True)