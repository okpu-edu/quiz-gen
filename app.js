class QuizApp {
    constructor() {
        this.questions = [];
        this.quizzes = [];
        this.currentQuiz = null;
        this.currentQuizIndex = -1;
        this.currentQuestionIndex = 0;
        this.userAnswers = [];
        this.batchSize = 50;
        
        this.timerInterval = null;
        this.timeLeft = 0;
        this.startTime = 0;
        this.isSessionMode = false;
        this.autoNextTimeout = null;

        this.settings = {
            instantFeedback: true,
            autoNext: true,
            delay: 2,
            theme: 'midnight'
        };

        this.screens = {
            home: document.getElementById('home-screen'),
            dashboard: document.getElementById('dashboard-screen'),
            play: document.getElementById('quiz-play-screen'),
            result: document.getElementById('result-screen'),
            review: document.getElementById('review-screen')
        };

        this.init();
    }

    init() {
        this.loadSettings();
        this.applyTheme();

        const dropZone = document.getElementById('drop-zone');
        const fileInput = document.getElementById('file-input');
        const fileSelectBtn = document.getElementById('file-select-btn');

        fileSelectBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => this.handleFile(e.target.files[0]));

        dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
        dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            this.handleFile(e.dataTransfer.files[0]);
        });

        // Navigation
        document.getElementById('home-toggle').addEventListener('click', () => this.goHome());
        document.getElementById('settings-toggle').addEventListener('click', () => document.getElementById('settings-modal').classList.add('active'));
        document.getElementById('close-settings').addEventListener('click', () => {
            this.saveSettings();
            this.applyTheme();
            document.getElementById('settings-modal').classList.remove('active');
        });

        document.getElementById('setting-delay').addEventListener('input', (e) => {
            document.getElementById('delay-val').textContent = e.target.value;
        });

        document.getElementById('back-to-upload').addEventListener('click', () => this.showScreen('home'));
        document.getElementById('start-session-mode').addEventListener('click', () => this.startSessionMode());
        document.getElementById('prev-btn').addEventListener('click', () => this.prevQuestion());
        document.getElementById('next-btn').addEventListener('click', () => this.nextQuestion());
        document.getElementById('finish-btn').addEventListener('click', () => this.finishQuiz());
        document.getElementById('retry-btn').addEventListener('click', () => this.restartQuiz());
        document.getElementById('home-btn').addEventListener('click', () => this.showScreen('dashboard'));
        document.getElementById('review-mistakes-btn').addEventListener('click', () => this.startReviewMode());
        document.getElementById('finish-review').addEventListener('click', () => this.showScreen('result'));
    }

    loadSettings() {
        const saved = localStorage.getItem('quizSettings');
        if (saved) {
            const parsed = JSON.parse(saved);
            this.settings = { ...this.settings, ...parsed };
        }
        document.getElementById('setting-instant-feedback').checked = this.settings.instantFeedback;
        document.getElementById('setting-auto-next').checked = this.settings.autoNext;
        document.getElementById('setting-delay').value = this.settings.delay;
        document.getElementById('delay-val').textContent = this.settings.delay;
        document.getElementById('setting-theme').value = this.settings.theme;
    }

    saveSettings() {
        this.settings.instantFeedback = document.getElementById('setting-instant-feedback').checked;
        this.settings.autoNext = document.getElementById('setting-auto-next').checked;
        this.settings.delay = parseInt(document.getElementById('setting-delay').value);
        this.settings.theme = document.getElementById('setting-theme').value;
        localStorage.setItem('quizSettings', JSON.stringify(this.settings));
    }

    applyTheme() {
        document.body.setAttribute('data-theme', this.settings.theme);
        const colors = { midnight: '#020308', light: '#fcfcfd', ocean: '#000b14', aura: '#0d001a' };
        document.getElementById('meta-theme-color').setAttribute('content', colors[this.settings.theme]);
    }

    showScreen(screenId) {
        Object.values(this.screens).forEach(s => s.classList.remove('active'));
        this.screens[screenId].classList.add('active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    goHome() {
        const isQuizActive = this.screens.play.classList.contains('active');
        if (isQuizActive) {
            if (confirm('Тест әлі аяқталған жоқ. Шынымен шыққыңыз келе ме?')) {
                this.stopAllIntervals();
                this.showScreen(this.questions.length > 0 ? 'dashboard' : 'home');
            }
        } else {
            this.showScreen(this.questions.length > 0 ? 'dashboard' : 'home');
        }
    }

    stopAllIntervals() {
        if (this.timerInterval) clearInterval(this.timerInterval);
        if (this.autoNextTimeout) clearTimeout(this.autoNextTimeout);
    }

    async handleFile(file) {
        if (!file) return;
        const text = await file.text();
        this.parseQuestions(text);
        if (this.questions.length > 0) {
            this.createQuizzes();
            this.renderDashboard();
            this.showScreen('dashboard');
        } else {
            alert('Файлда сұрақтар табылмады.');
        }
    }

    parseQuestions(text) {
        const parts = text.split(/<question>/i).filter(p => p.trim());
        this.questions = parts.map(part => {
            const lines = part.split(/<variant>/i).map(l => l.trim()).filter(l => l);
            return {
                text: lines[0],
                variants: lines.slice(1).map((v, i) => ({ text: v, isCorrect: i === 0 }))
            };
        });
        document.getElementById('total-questions-info').textContent = `Барлығы: ${this.questions.length} сұрақ`;
    }

    createQuizzes() {
        this.quizzes = [];
        for (let i = 0; i < this.questions.length; i += this.batchSize) {
            this.quizzes.push(this.questions.slice(i, i + this.batchSize));
        }
    }

    renderDashboard() {
        const list = document.getElementById('quiz-list');
        list.innerHTML = '';
        this.quizzes.forEach((quiz, index) => {
            const card = document.createElement('div');
            card.className = 'quiz-card';
            card.innerHTML = `<span class="num">${index + 1}</span><p>Тест</p><small>${quiz.length} сұрақ</small>`;
            card.onclick = () => this.startQuiz(index);
            list.appendChild(card);
        });
    }

    startQuiz(index) {
        this.isSessionMode = false;
        this.currentQuizIndex = index;
        this.currentQuiz = this.quizzes[index];
        this.commonStart();
        document.getElementById('quiz-title').textContent = `Тест #${index + 1}`;
        document.getElementById('quiz-timer').style.display = 'none';
    }

    startSessionMode() {
        this.isSessionMode = true;
        this.currentQuizIndex = -1;
        const shuffled = [...this.questions].sort(() => Math.random() - 0.5);
        this.currentQuiz = shuffled.slice(0, 50);
        this.commonStart();
        document.getElementById('quiz-title').textContent = `Сессия Режимі`;
        this.timeLeft = 60 * 60;
        this.startTimer();
    }

    commonStart() {
        this.stopAllIntervals();
        this.currentQuestionIndex = 0;
        this.userAnswers = new Array(this.currentQuiz.length).fill(null);
        this.startTime = Date.now();
        this.renderQuestion();
        this.showScreen('play');
    }

    startTimer() {
        const display = document.getElementById('quiz-timer');
        display.style.display = 'block';
        const updateTimer = () => {
            if (this.timeLeft <= 0) { this.finishQuiz(true); return; }
            this.timeLeft--;
            const hours = Math.floor(this.timeLeft / 3600);
            const mins = Math.floor((this.timeLeft % 3600) / 60);
            const secs = this.timeLeft % 60;
            display.textContent = `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        };
        updateTimer();
        this.timerInterval = setInterval(updateTimer, 1000);
    }

    renderQuestion() {
        if (this.autoNextTimeout) clearTimeout(this.autoNextTimeout);
        document.getElementById('auto-next-indicator').textContent = '';
        const question = this.currentQuiz[this.currentQuestionIndex];
        const container = document.getElementById('variants-container');
        const textElem = document.getElementById('question-text');
        textElem.textContent = question.text;
        container.innerHTML = '';
        if (!question.shuffledVariants) {
            question.shuffledVariants = [...question.variants].sort(() => Math.random() - 0.5);
        }
        const answered = this.userAnswers[this.currentQuestionIndex] !== null;
        question.shuffledVariants.forEach((variant, vIndex) => {
            const btn = document.createElement('button');
            btn.className = 'variant-btn';
            const isSelected = this.userAnswers[this.currentQuestionIndex] === vIndex;
            if (isSelected) btn.classList.add('selected');
            if (answered && this.settings.instantFeedback) {
                btn.classList.add('disabled');
                if (variant.isCorrect) btn.classList.add('correct');
                else if (isSelected) btn.classList.add('incorrect');
            }
            btn.textContent = variant.text;
            btn.onclick = () => this.selectVariant(vIndex);
            container.appendChild(btn);
        });
        this.updateQuizUI();
    }

    selectVariant(index) {
        if (this.userAnswers[this.currentQuestionIndex] !== null && this.settings.instantFeedback) return;
        this.userAnswers[this.currentQuestionIndex] = index;
        if (this.settings.instantFeedback) {
            this.renderQuestion();
            if (this.settings.autoNext && this.currentQuestionIndex < this.currentQuiz.length - 1) {
                let countdown = this.settings.delay;
                const indicator = document.getElementById('auto-next-indicator');
                const tick = () => {
                    if (countdown <= 0) { this.nextQuestion(); }
                    else { indicator.textContent = `Келесі: ${countdown}с`; countdown--; this.autoNextTimeout = setTimeout(tick, 1000); }
                };
                tick();
            }
        } else {
            const buttons = document.querySelectorAll('.variant-btn');
            buttons.forEach((btn, i) => btn.classList.toggle('selected', i === index));
        }
    }

    updateQuizUI() {
        const total = this.currentQuiz.length;
        const current = this.currentQuestionIndex + 1;
        document.getElementById('question-counter').textContent = `${current} / ${total}`;
        document.getElementById('quiz-progress').style.width = `${(current / total) * 100}%`;
        document.getElementById('prev-btn').style.visibility = this.currentQuestionIndex === 0 ? 'hidden' : 'visible';
        const isLast = this.currentQuestionIndex === total - 1;
        document.getElementById('next-btn').style.display = isLast ? 'none' : 'block';
        document.getElementById('finish-btn').style.display = isLast ? 'block' : 'none';
    }

    nextQuestion() { if (this.currentQuestionIndex < this.currentQuiz.length - 1) { this.currentQuestionIndex++; this.renderQuestion(); } }
    prevQuestion() { if (this.currentQuestionIndex > 0) { this.currentQuestionIndex--; this.renderQuestion(); } }

    finishQuiz(isTimeUp = false) {
        this.stopAllIntervals();
        let correctCount = 0;
        this.currentQuiz.forEach((q, i) => {
            const sel = this.userAnswers[i];
            if (sel !== null && q.shuffledVariants[sel].isCorrect) correctCount++;
        });
        const total = this.currentQuiz.length;
        const timeSpentMs = Date.now() - this.startTime;
        document.getElementById('correct-count').textContent = correctCount;
        document.getElementById('total-count').textContent = total;
        document.getElementById('time-spent').textContent = `Уақыт: ${Math.floor(timeSpentMs / 60000)}м ${Math.floor((timeSpentMs % 60000) / 1000)}с`;
        document.getElementById('result-title').textContent = isTimeUp ? 'Уақыт аяқталды!' : 'Тест аяқталды!';
        
        // Show/Hide Review button
        document.getElementById('review-mistakes-btn').style.display = (total - correctCount > 0) ? 'flex' : 'none';

        this.showScreen('result');
    }

    startReviewMode() {
        const list = document.getElementById('review-list');
        list.innerHTML = '';
        let mistakesFound = false;

        this.currentQuiz.forEach((q, i) => {
            const selIdx = this.userAnswers[i];
            const correctVariant = q.shuffledVariants.find(v => v.isCorrect);
            const userVariant = selIdx !== null ? q.shuffledVariants[selIdx] : null;

            if (!userVariant || !userVariant.isCorrect) {
                mistakesFound = true;
                const card = document.createElement('div');
                card.className = 'review-card';
                card.innerHTML = `
                    <h4>${i + 1}. ${q.text}</h4>
                    <div class="review-choices">
                        ${userVariant ? `
                            <div class="choice user">
                                <div class="choice-label">Сіздің жауабыңыз:</div>
                                ${userVariant.text}
                            </div>
                        ` : `
                            <div class="choice user">
                                <div class="choice-label">Жауап берілмеді</div>
                            </div>
                        `}
                        <div class="choice correct">
                            <div class="choice-label">Дұрыс жауап:</div>
                            ${correctVariant.text}
                        </div>
                    </div>
                `;
                list.appendChild(card);
            }
        });

        if (!mistakesFound) {
            alert('Қателер табылмады! Барлығы дұрыс.');
            return;
        }

        this.showScreen('review');
    }

    restartQuiz() {
        this.currentQuiz.forEach(q => delete q.shuffledVariants);
        if (this.isSessionMode) this.startSessionMode();
        else this.startQuiz(this.currentQuizIndex);
    }
}

document.addEventListener('DOMContentLoaded', () => { window.app = new QuizApp(); });
