// ============================================
// SENTIMENT X-RAY - FINAL JAVASCRIPT
// ============================================

// SESSION STATISTICS
let counts = {
    Positive: 0,
    Negative: 0,
    Neutral: 0
};

let analysisInProgress = false;


// ============================================
// ELEMENT HELPERS
// ============================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.innerText = value;
    }
}


// ============================================
// INITIALIZE SENTIMENT CHART
// ============================================

const ctx = getElement('sentimentChart');

let chart = null;

if (ctx && typeof Chart !== 'undefined') {

    chart = new Chart(ctx, {
        type: 'doughnut',

        data: {
            labels: ['Positive', 'Negative', 'Neutral'],

            datasets: [{
                data: [0, 0, 0],

                backgroundColor: [
                    '#65e5b5',
                    '#ff718f',
                    '#a78bfa'
                ],

                borderWidth: 3,
                borderColor: '#19192d'
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    labels: {
                        color: 'white'
                    }
                }
            }
        }
    });
}


// ============================================
// DELAY FUNCTION
// ============================================

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}


// ============================================
// SAMPLE REVIEW BUTTONS
// ============================================

function setReview(text) {

    const input = getElement('review');

    if (input) {
        input.value = text;
    }
}


// ============================================
// NORMALIZE TOKEN DATA
// ============================================

function normalizeTokens(tokens) {

    if (!Array.isArray(tokens)) {
        return [];
    }

    return tokens.map(item => {

        if (typeof item === 'string') {
            return {
                word: item,
                value: 0,
                label: 'Neutral'
            };
        }

        return {
            word: String(item.word || ''),
            value: Number(item.value || 0),
            label: item.label || 'Neutral'
        };
    });
}


// ============================================
// RESET EXPLANATION
// ============================================

function resetExplanation() {

    setText('decisionFlow', 'Waiting for analysis...');

    setText(
        'finalExplanation',
        'Your prediction will appear here.'
    );

    setText('analysisPositive', '0%');
    setText('analysisNegative', '0%');
    setText('analysisNeutral', '0%');

    setText('analysisCompound', 'Waiting...');

    setText(
        'rawScore',
        'Adjusted valence: Waiting...'
    );

    setText(
        'calcResult',
        'Waiting for calculation...'
    );

    setText('scorePointer', 'Waiting...');

    const tokenArea = getElement('tokenArea');
    const wordArea = getElement('wordExplanation');

    if (tokenArea) tokenArea.innerHTML = '';
    if (wordArea) wordArea.innerHTML = '';

    for (let i = 1; i <= 4; i++) {

        const step = getElement('calc' + i);

        if (step) {
            step.classList.remove('active');
        }
    }
}


// ============================================
// MAIN SENTIMENT ANALYSIS
// ============================================

async function analyseReview() {

    // PREVENT OVERLAPPING ANALYSES

    if (analysisInProgress) {
        return;
    }

    const input = getElement('review');

    if (!input) {
        alert('Review input field not found.');
        return;
    }

    const review = input.value.trim();

    if (!review) {
        alert('Please enter a review!');
        return;
    }

    if (review.length > 1000) {
        alert('Review is too long.');
        return;
    }

    analysisInProgress = true;

    const initial = getElement('initial');
    const result = getElement('result');
    const loader = getElement('loader');

    if (initial) initial.classList.add('hidden');
    if (result) result.classList.add('hidden');
    if (loader) loader.classList.remove('hidden');

    resetExplanation();

    try {

        // SEND REVIEW TO FLASK BACKEND

        const response = await fetch('/analyse', {

            method: 'POST',

            headers: {
                'Content-Type': 'application/json'
            },

            body: JSON.stringify({
                review: review
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || 'Analysis failed.'
            );
        }

        // VALIDATE RESPONSE

        if (!['Positive', 'Negative', 'Neutral'].includes(data.sentiment)) {
            throw new Error('Invalid sentiment response.');
        }

        const tokens = normalizeTokens(data.tokens);

        const compound = Number(data.compound);

        if (!Number.isFinite(compound)) {
            throw new Error('Invalid compound score.');
        }

        // DISPLAY RESULT

        if (loader) loader.classList.add('hidden');
        if (result) result.classList.remove('hidden');

        const sentimentElement = getElement('sentiment');

        if (sentimentElement) {

            sentimentElement.innerText = data.sentiment;

            sentimentElement.style.color =
                data.sentiment === 'Positive' ? '#65e5b5' :
                data.sentiment === 'Negative' ? '#ff718f' :
                '#a78bfa';
        }

        setText(
            'compound',
            'Compound score: ' + compound.toFixed(3)
        );

        // UPDATE SENTIMENT BARS

        updateBar('positive', data.positive);
        updateBar('negative', data.negative);
        updateBar('neutral', data.neutral);

        // UPDATE SESSION CHART

        counts[data.sentiment]++;

        if (chart) {

            chart.data.datasets[0].data = [
                counts.Positive,
                counts.Negative,
                counts.Neutral
            ];

            chart.update();
        }

        // RUN EXPLANATION SEQUENTIALLY

        const tokenElements = await animateTokenization(
            tokens,
            review
        );

        await animateWordAnalysis(
            tokens,
            tokenElements
        );

        await animateScoreCalculation(data);

        await animateFinalDecision(data);

    }

    catch (error) {

        console.error('Analysis error:', error);

        if (loader) loader.classList.add('hidden');

        if (initial) initial.classList.remove('hidden');

        alert(error.message || 'Something went wrong.');
    }

    finally {

        analysisInProgress = false;
    }
}


// ============================================
// STEP 1: TOKENIZATION
// ============================================

async function animateTokenization(tokens, originalReview) {

    const area = getElement('tokenArea');

    if (!area) return [];

    area.innerHTML = '';

    const regex = /\b[\w']+\b/g;

    const tokenElements = [];

    let lastPosition = 0;

    for (const item of tokens) {

        const match = regex.exec(originalReview);

        if (!match) break;

        // PRESERVE SPACES AND PUNCTUATION

        area.appendChild(
            document.createTextNode(
                originalReview.slice(
                    lastPosition,
                    match.index
                )
            )
        );

        // CREATE WORD ELEMENT

        const word = document.createElement('span');

        word.className = 'token neutral';

        word.innerText = item.word;

        area.appendChild(word);

        tokenElements.push(word);

        lastPosition = regex.lastIndex;

        await delay(50);
    }

    // PRESERVE REMAINING TEXT

    area.appendChild(
        document.createTextNode(
            originalReview.slice(lastPosition)
        )
    );

    return tokenElements;
}


// ============================================
// STEP 2: WORD SENTIMENT IDENTIFICATION
// ============================================

async function animateWordAnalysis(tokens, tokenElements) {

    const area = getElement('wordExplanation');

    if (!area) return;

    area.innerHTML = '';

    let positiveCount = 0;
    let negativeCount = 0;
    let neutralCount = 0;

    // DETECTION SUMMARY

    const summary = document.createElement('div');

    summary.className = 'detection-summary';

    summary.innerHTML = `

        <div class="detection-card positive-card">

            <span>🟢 POSITIVE WORDS</span>

            <strong id="positiveCount">0</strong>

        </div>

        <div class="detection-card negative-card">

            <span>🔴 NEGATIVE WORDS</span>

            <strong id="negativeCount">0</strong>

        </div>

        <div class="detection-card neutral-card">

            <span>⚪ NEUTRAL WORDS</span>

            <strong id="neutralCount">0</strong>

        </div>

    `;

    area.appendChild(summary);

    // ANALYZE EACH WORD

    for (let i = 0; i < tokens.length; i++) {

        const item = tokens[i];

        let colorClass = 'neutral';

        let category = 'NEUTRAL WORD';

        if (item.label === 'Positive') {

            colorClass = 'positive';

            category = 'POSITIVE WORD';

            positiveCount++;
        }

        else if (item.label === 'Negative') {

            colorClass = 'negative';

            category = 'NEGATIVE WORD';

            negativeCount++;
        }

        else {

            neutralCount++;
        }

        // HIGHLIGHT TOKEN

        if (tokenElements[i]) {

            tokenElements[i].classList.remove(
                'positive',
                'negative',
                'neutral'
            );

            tokenElements[i].classList.add(colorClass);
        }

        // CREATE WORD ROW

        const row = document.createElement('div');

        row.className = 'word-row ' + colorClass;

        const word = document.createElement('strong');

        word.innerText = item.word;

        const meaning = document.createElement('span');

        meaning.innerText = category;

        const value = document.createElement('span');

        value.innerText =
            'Lexicon value: ' + item.value;

        row.appendChild(word);

        row.appendChild(meaning);

        row.appendChild(value);

        area.appendChild(row);

        // UPDATE COUNTERS

        setText('positiveCount', positiveCount);

        setText('negativeCount', negativeCount);

        setText('neutralCount', neutralCount);

        await delay(80);
    }
}


// ============================================
// STEP 3: SENTIMENT SCORE CALCULATION
// ============================================

async function animateScoreCalculation(data) {

    const compound = Number(data.compound);

    const steps = [];

    for (let i = 1; i <= 4; i++) {

        steps.push(getElement('calc' + i));
    }

    // UPDATE PERCENTAGES

    setText(
        'analysisPositive',
        Number(data.positive).toFixed(1) + '%'
    );

    await delay(300);

    setText(
        'analysisNegative',
        Number(data.negative).toFixed(1) + '%'
    );

    await delay(300);

    setText(
        'analysisNeutral',
        Number(data.neutral).toFixed(1) + '%'
    );

    // STEP 1

    if (steps[0]) steps[0].classList.add('active');

    await delay(500);

    // STEP 2

    if (steps[1]) steps[1].classList.add('active');

    await delay(500);

    // STEP 3

    if (steps[2]) steps[2].classList.add('active');

    // CALCULATE APPROXIMATE VALENCE

    let adjustedValence = 'Unavailable';

    if (Math.abs(compound) < 1) {

        const value =
            compound * Math.sqrt(
                15 / (1 - compound * compound)
            );

        adjustedValence = value.toFixed(3);
    }

    setText(
        'rawScore',
        'Adjusted valence (S): ' + adjustedValence
    );

    setText(
        'analysisCompound',
        compound.toFixed(3)
    );

    await delay(700);

    // STEP 4

    if (steps[3]) steps[3].classList.add('active');

    setText(
        'calcResult',
        'Final classification: ' + data.sentiment
    );

    await delay(500);
}


// ============================================
// STEP 4: FINAL SENTIMENT DECISION
// ============================================

async function animateFinalDecision(data) {

    const flow = getElement('decisionFlow');

    const final = getElement('finalExplanation');

    const pointer = getElement('scorePointer');

    const compound = Number(data.compound);

    // DISPLAY SCORE

    if (pointer) {

        pointer.innerText = compound.toFixed(3);

        pointer.style.color =
            data.sentiment === 'Positive' ? '#65e5b5' :
            data.sentiment === 'Negative' ? '#ff718f' :
            '#a78bfa';
    }

    if (!flow || !final) return;

    flow.innerHTML =
        'VADER evaluates the complete review using its sentiment lexicon and contextual rules.';

    await delay(500);

    flow.innerHTML +=
        '<br><br>Compound score: <strong>' +
        compound.toFixed(3) +
        '</strong>';

    await delay(500);

    // CLASSIFICATION EXPLANATION

    const thresholdSentiment =
        compound >= 0.25 ? 'Positive' :
        compound <= -0.25 ? 'Negative' :
        'Neutral';

    if (data.sentiment === thresholdSentiment) {

        flow.innerHTML +=
            '<br><br>VADER threshold classification: ' +
            thresholdSentiment.toUpperCase();

    }

    else {

        flow.innerHTML +=
            '<br><br>Custom classification rule overrode the VADER threshold.';

        flow.innerHTML +=
            '<br>Final classification: ' +
            data.sentiment.toUpperCase();
    }

    // FINAL RESULT

    if (data.sentiment === 'Positive') {

        final.style.color = '#65e5b5';

        final.innerHTML =
            '✓ POSITIVE SENTIMENT DETECTED';
    }

    else if (data.sentiment === 'Negative') {

        final.style.color = '#ff718f';

        final.innerHTML =
            '✕ NEGATIVE SENTIMENT DETECTED';
    }

    else {

        final.style.color = '#a78bfa';

        final.innerHTML =
            '● NEUTRAL SENTIMENT DETECTED';
    }
}


// ============================================
// UPDATE SENTIMENT RESULT BARS
// ============================================

function updateBar(name, value) {

    const number = Number(value) || 0;

    const valueElement = getElement(name + 'Value');

    const barElement = getElement(name + 'Bar');

    if (valueElement) {

        valueElement.innerText =
            number.toFixed(1) + '%';
    }

    if (barElement) {

        barElement.style.width =
            Math.max(0, Math.min(100, number)) + '%';
    }
}