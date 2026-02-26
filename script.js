/**
 * WaterTracker - Daily Water Intake Tracker
 * Features: Visual fill, streak tracking, reminders, history
 */

// State management
const state = {
    currentIntake: 0,
    dailyGoal: 2000,
    streak: 0,
    history: [],
    remindersEnabled: false,
    reminderInterval: 2,
    lastReminderTime: null,
    lastCompletedDate: null
};

// DOM Elements
const elements = {
    waterFill: document.getElementById('waterFill'),
    percentage: document.getElementById('percentage'),
    currentIntake: document.getElementById('currentIntake'),
    dailyGoal: document.getElementById('dailyGoal'),
    streakCount: document.getElementById('streakCount'),
    streakSection: document.getElementById('streakSection'),
    historyList: document.getElementById('historyList'),
    goalInput: document.getElementById('goalInput'),
    reminderToggle: document.getElementById('reminderToggle'),
    reminderInterval: document.getElementById('reminderInterval'),
    reminderTime: document.getElementById('reminderTime'),
    customAmount: document.getElementById('customAmount'),
    notification: document.getElementById('notification')
};

// Initialize
function init() {
    loadData();
    setupEventListeners();
    updateUI();
    checkDailyReset();
    checkStreak();
    requestNotificationPermission();
}

// Load data from localStorage
function loadData() {
    const today = new Date().toDateString();
    const saved = localStorage.getItem('waterTracker');
    
    if (saved) {
        const data = JSON.parse(saved);
        
        // Check if it's a new day
        if (data.date === today) {
            state.currentIntake = data.currentIntake || 0;
            state.history = data.history || [];
        } else {
            // New day - save yesterday's completion status
            if (state.currentIntake >= state.dailyGoal) {
                state.lastCompletedDate = data.date;
            }
            state.currentIntake = 0;
            state.history = [];
        }
        
        state.dailyGoal = data.dailyGoal || 2000;
        state.streak = data.streak || 0;
        state.remindersEnabled = data.remindersEnabled || false;
        state.reminderInterval = data.reminderInterval || 2;
        state.lastCompletedDate = data.lastCompletedDate || null;
    }
    
    // Update input values
    elements.goalInput.value = state.dailyGoal;
    elements.reminderToggle.checked = state.remindersEnabled;
    elements.reminderTime.value = state.reminderInterval;
    elements.reminderInterval.style.display = state.remindersEnabled ? 'flex' : 'none';
}

// Save data to localStorage
function saveData() {
    const data = {
        ...state,
        date: new Date().toDateString()
    };
    localStorage.setItem('waterTracker', JSON.stringify(data));
}

// Setup event listeners
function setupEventListeners() {
    // Add water buttons
    document.querySelectorAll('.add-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const amount = parseInt(btn.dataset.amount);
            addWater(amount);
        });
    });
    
    // Custom amount
    document.getElementById('addCustom').addEventListener('click', () => {
        const amount = parseInt(elements.customAmount.value);
        if (amount > 0 && amount <= 5000) {
            addWater(amount);
            elements.customAmount.value = '';
        } else {
            showNotification('Please enter a valid amount (1-5000ml)', 'info');
        }
    });
    
    // Enter key for custom input
    elements.customAmount.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            document.getElementById('addCustom').click();
        }
    });
    
    // Goal input
    elements.goalInput.addEventListener('change', () => {
        const newGoal = parseInt(elements.goalInput.value);
        if (newGoal >= 500 && newGoal <= 5000) {
            state.dailyGoal = newGoal;
            saveData();
            updateUI();
            showNotification(`Daily goal updated to ${newGoal}ml`, 'success');
        }
    });
    
    // Reminder toggle
    elements.reminderToggle.addEventListener('change', () => {
        state.remindersEnabled = elements.reminderToggle.checked;
        elements.reminderInterval.style.display = state.remindersEnabled ? 'flex' : 'none';
        saveData();
        
        if (state.remindersEnabled) {
            requestNotificationPermission();
            showNotification('Reminders enabled!', 'success');
        } else {
            showNotification('Reminders disabled', 'info');
        }
    });
    
    // Reminder interval
    elements.reminderTime.addEventListener('change', () => {
        state.reminderInterval = parseInt(elements.reminderTime.value);
        saveData();
    });
    
    // Clear history
    document.getElementById('clearHistory').addEventListener('click', () => {
        if (confirm('Clear today\'s history? This cannot be undone.')) {
            state.currentIntake = 0;
            state.history = [];
            saveData();
            updateUI();
            showNotification('History cleared', 'info');
        }
    });
}

// Add water
function addWater(amount) {
    const oldPercentage = (state.currentIntake / state.dailyGoal) * 100;
    
    state.currentIntake += amount;
    state.history.push({
        amount: amount,
        time: new Date().toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit' 
        })
    });
    
    const newPercentage = (state.currentIntake / state.dailyGoal) * 100;
    
    // Check if goal reached
    if (oldPercentage < 100 && newPercentage >= 100) {
        celebrate();
        showNotification('🎉 Congratulations! You reached your daily goal!', 'success');
        updateStreak();
    } else {
        showNotification(`+${amount}ml added!`, 'success');
    }
    
    saveData();
    updateUI();
}

// Delete history item
function deleteHistoryItem(index) {
    const item = state.history[index];
    state.currentIntake = Math.max(0, state.currentIntake - item.amount);
    state.history.splice(index, 1);
    saveData();
    updateUI();
    showNotification('Entry removed', 'info');
}

// Update UI
function updateUI() {
    // Calculate percentage
    const percentage = Math.min((state.currentIntake / state.dailyGoal) * 100, 100);
    
    // Update water fill
    elements.waterFill.style.height = `${percentage}%`;
    elements.percentage.textContent = `${Math.round(percentage)}%`;
    
    // Update stats
    elements.currentIntake.textContent = state.currentIntake;
    elements.dailyGoal.textContent = state.dailyGoal;
    elements.streakCount.textContent = state.streak;
    
    // Update history
    renderHistory();
    
    // Update streak visibility
    elements.streakSection.style.display = state.streak > 0 ? 'inline-flex' : 'none';
}

// Render history
function renderHistory() {
    if (state.history.length === 0) {
        elements.historyList.innerHTML = '<p class="empty-state">No water added yet today. Start hydrating! 💧</p>';
        return;
    }
    
    elements.historyList.innerHTML = state.history.map((item, index) => `
        <div class="history-item">
            <span class="history-amount">+${item.amount}ml</span>
            <span class="history-time">${item.time}</span>
            <button class="history-delete" onclick="deleteHistoryItem(${index})" title="Remove">×</button>
        </div>
    `).reverse().join('');
}

// Check daily reset
function checkDailyReset() {
    const today = new Date().toDateString();
    const saved = localStorage.getItem('waterTracker');
    
    if (saved) {
        const data = JSON.parse(saved);
        if (data.date !== today && data.currentIntake > 0) {
            // Check if yesterday was completed
            if (data.currentIntake >= data.dailyGoal) {
                state.lastCompletedDate = data.date;
            }
        }
    }
}

// Check and update streak
function checkStreak() {
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    
    // If last completed was yesterday or today, streak continues
    if (state.lastCompletedDate === yesterday || state.lastCompletedDate === today) {
        // Streak is valid
    } else if (state.lastCompletedDate) {
        // Check if more than one day passed
        const lastDate = new Date(state.lastCompletedDate);
        const daysDiff = Math.floor((Date.now() - lastDate.getTime()) / 86400000);
        
        if (daysDiff > 1) {
            // Streak broken
            state.streak = 0;
            saveData();
        }
    }
}

// Update streak when goal reached
function updateStreak() {
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    
    if (state.lastCompletedDate === yesterday || state.lastCompletedDate === today) {
        // Already counted for today or streak continues
        if (state.lastCompletedDate !== today) {
            state.streak++;
            state.lastCompletedDate = today;
        }
    } else {
        // New streak
        state.streak = 1;
        state.lastCompletedDate = today;
    }
    
    saveData();
}

// Show notification
function showNotification(message, type = 'info') {
    elements.notification.textContent = message;
    elements.notification.className = `notification ${type} show`;
    
    setTimeout(() => {
        elements.notification.classList.remove('show');
    }, 3000);
}

// Celebration animation
function celebrate() {
    elements.waterFill.parentElement.classList.add('celebrate');
    
    // Create confetti
    const colors = ['#2196F3', '#03A9F4', '#00BCD4', '#4FC3F7', '#81D4FA'];
    
    for (let i = 0; i < 50; i++) {
        setTimeout(() => {
            createConfetti(colors[Math.floor(Math.random() * colors.length)]);
        }, i * 30);
    }
    
    setTimeout(() => {
        elements.waterFill.parentElement.classList.remove('celebrate');
    }, 500);
}

// Create confetti particle
function createConfetti(color) {
    const confetti = document.createElement('div');
    confetti.className = 'confetti';
    confetti.style.backgroundColor = color;
    confetti.style.left = Math.random() * 100 + 'vw';
    confetti.style.animation = `confetti-fall ${Math.random() * 2 + 2}s linear forwards`;
    document.body.appendChild(confetti);
    
    setTimeout(() => {
        confetti.remove();
    }, 4000);
}

// Request notification permission
function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}

// Send reminder notification
function sendReminder() {
    if (!state.remindersEnabled) return;
    
    const now = Date.now();
    const hoursSinceLastReminder = state.lastReminderTime 
        ? (now - state.lastReminderTime) / 3600000 
        : Infinity;
    
    if (hoursSinceLastReminder >= state.reminderInterval) {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('💧 Time to hydrate!', {
                body: `You've had ${state.currentIntake}ml today. Keep going!`,
                icon: '💧',
                badge: '💧'
            });
            state.lastReminderTime = now;
            saveData();
        }
    }
}

// Check reminders periodically
setInterval(() => {
    if (state.remindersEnabled && state.currentIntake < state.dailyGoal) {
        sendReminder();
    }
}, 60000); // Check every minute

// Initialize app
document.addEventListener('DOMContentLoaded', init);

// Expose delete function globally
window.deleteHistoryItem = deleteHistoryItem;
