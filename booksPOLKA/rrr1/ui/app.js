// Глобальные переменные
let currentUser = null;
let currentTradeUser = null;
let pywebviewReady = false;

// Ожидание готовности pywebview
function waitForPywebview() {
    return new Promise((resolve) => {
        // Если pywebview уже доступен
        if (typeof pywebview !== 'undefined' && pywebview.api) {
            console.log('✅ pywebview уже готов');
            pywebviewReady = true;
            resolve(true);
            return;
        }
        
        // Ждем события _pywebviewready
        window.addEventListener('pywebviewready', function() {
            console.log('✅ Событие pywebviewready получено');
            pywebviewReady = true;
            resolve(true);
        });
        
        // Таймаут на случай, если событие не придет
        setTimeout(() => {
            if (typeof pywebview !== 'undefined' && pywebview.api) {
                console.log('✅ pywebview готов (через таймаут)');
                pywebviewReady = true;
                resolve(true);
            } else {
                console.error('❌ pywebview не инициализирован');
                resolve(false);
            }
        }, 2000);
    });
}

// API вызовы
async function callAPI(method, ...args) {
    console.log(`Вызов API: ${method}`, args);
    
    // Проверяем готовность pywebview
    if (!pywebviewReady) {
        console.log('Ожидание инициализации pywebview...');
        await waitForPywebview();
    }
    
    if (typeof pywebview === 'undefined' || !pywebview.api) {
        console.error('ОШИБКА: pywebview не найден!');
        return { success: false, error: 'Not in webview' };
    }
    
    try {
        if (!pywebview.api[method]) {
            console.error(`ОШИБКА: Метод ${method} не найден в API`);
            return { success: false, error: `Метод ${method} не найден` };
        }
        
        const result = await pywebview.api[method](...args);
        console.log(`Результат API ${method}:`, result);
        return JSON.parse(result);
    } catch (error) {
        console.error(`ОШИБКА при вызове ${method}:`, error);
        return { success: false, error: error.toString() };
    }
}

// Авторизация
function showLoginForm() {
    document.getElementById('login-form').classList.remove('hidden');
    document.getElementById('register-form').classList.add('hidden');
    document.querySelectorAll('.auth-tabs .tab-btn').forEach((btn, i) => {
        btn.classList.toggle('active', i === 0);
    });
}

function showRegisterForm() {
    document.getElementById('login-form').classList.add('hidden');
    document.getElementById('register-form').classList.remove('hidden');
    document.querySelectorAll('.auth-tabs .tab-btn').forEach((btn, i) => {
        btn.classList.toggle('active', i === 1);
    });
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    const errorDiv = document.getElementById('login-error');
    
    const result = await callAPI('login', username, password);
    
    if (result.success) {
        currentUser = result.user;
        showMainPage();
    } else {
        errorDiv.textContent = result.error || 'Ошибка входа';
    }
});

document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('register-username').value;
    const password = document.getElementById('register-password').value;
    const passwordConfirm = document.getElementById('register-password-confirm').value;
    const errorDiv = document.getElementById('register-error');
    
    if (password !== passwordConfirm) {
        errorDiv.textContent = 'Пароли не совпадают';
        return;
    }
    
    if (password.length < 4) {
        errorDiv.textContent = 'Пароль должен быть минимум 4 символа';
        return;
    }
    
    const result = await callAPI('register', username, password);
    
    if (result.success) {
        errorDiv.textContent = '';
        errorDiv.style.color = 'green';
        errorDiv.textContent = 'Регистрация успешна! Теперь войдите в систему.';
        setTimeout(() => {
            showLoginForm();
            document.getElementById('register-form').reset();
            errorDiv.textContent = '';
            errorDiv.style.color = '#e74c3c';
        }, 2000);
    } else {
        errorDiv.textContent = result.error || 'Ошибка регистрации';
    }
});

async function logout() {
    await callAPI('logout');
    currentUser = null;
    document.getElementById('auth-page').classList.add('active');
    document.getElementById('main-page').classList.remove('active');
    document.getElementById('login-form').reset();
    document.getElementById('register-form').reset();
}

// Возврат книги в общую полку
async function returnBook(bookId) {
    if (!confirm('Вы уверены, что хотите вернуть эту книгу в общую полку?')) {
        return;
    }
    
    const result = await callAPI('return_book', bookId);
    
    if (result.success) {
        alert('Книга успешно возвращена в общую полку!');
        loadMyBooks();
        loadCommonBooks();
    } else {
        alert(result.error || 'Ошибка при возврате книги');
    }
}

function showMainPage() {
    document.getElementById('auth-page').classList.remove('active');
    document.getElementById('main-page').classList.add('active');
    document.getElementById('username-display').textContent = currentUser.username;
    loadMyBooks();
    loadCommonBooks();
}

// Навигация
function showSection(sectionId) {
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(sectionId).classList.add('active');
    
    document.querySelectorAll('.nav-btn').forEach((btn, index) => {
        const sections = ['my-shelf', 'common-shelf', 'trade', 'offers'];
        btn.classList.toggle('active', sections[index] === sectionId);
    });
    
    // Загружаем данные для текущей секции
    switch(sectionId) {
        case 'my-shelf':
            loadMyBooks();
            break;
        case 'common-shelf':
            loadCommonBooks();
            break;
        case 'trade':
            loadUsersForTrade();
            break;
        case 'offers':
            loadOffers();
            break;
    }
}

// Загрузка моих книг
async function loadMyBooks() {
    const container = document.getElementById('my-books-list');
    const books = await callAPI('get_user_books');
    
    if (books.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>📚 Ваша полка пуста</h3>
                <p>Перейдите в "Общая полка", чтобы взять книги</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = books.map(book => `
        <div class="book-card">
            <h3>${book.title}</h3>
            <p class="author">Автор: ${book.author}</p>
            <p class="description">${book.description}</p>
            <div class="book-actions">
                <button class="read-btn" onclick="readBook(${book.id})">Читать</button>
                <button class="return-btn" onclick="returnBook(${book.id})">Вернуть книгу</button>
            </div>
        </div>
    `).join('');
}

// Загрузка книг с общей полки
async function loadCommonBooks() {
    const container = document.getElementById('common-books-list');
    const books = await callAPI('get_available_books');
    
    if (books.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>📚 Все книги разобраны</h3>
                <p>Предлагайте обмен другим пользователям в разделе "Обмен книгами"</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = books.map(book => `
        <div class="book-card">
            <h3>${book.title}</h3>
            <p class="author">Автор: ${book.author}</p>
            <p class="description">${book.description}</p>
            <div class="book-actions single">
                <button onclick="takeBook(${book.id})">Взять книгу</button>
            </div>
        </div>
    `).join('');
}

// Взять книгу с общей полки
async function takeBook(bookId) {
    const result = await callAPI('take_book', bookId);
    
    if (result.success) {
        loadCommonBooks();
        loadMyBooks();
    } else {
        alert(result.error);
    }
}

// Чтение книги
async function readBook(bookId) {
    const result = await callAPI('read_book', bookId);
    
    if (result.success) {
        const book = result.book;
        
        // Обновляем заголовок
        document.getElementById('reader-title').textContent = book.title;
        document.getElementById('reader-author').textContent = `Автор: ${book.author}`;
        document.getElementById('reader-pages').textContent = '';
        
        const textContent = document.getElementById('reader-content');
        const pdfViewer = document.getElementById('pdf-viewer');
        
        // Если есть PDF файл, показываем его в iframe
        if (result.has_pdf && result.pdf_data) {
            textContent.style.display = 'none';
            pdfViewer.style.display = 'block';
            // Загружаем PDF из base64 данных
            pdfViewer.src = 'data:application/pdf;base64,' + result.pdf_data;
        } else {
            // Если нет PDF, показываем сообщение
            pdfViewer.style.display = 'none';
            textContent.style.display = 'block';
            textContent.textContent = 'PDF файл для этой книги пока не добавлен. Ожидайте обновлений!';
        }
        
        document.getElementById('reader-modal').classList.add('active');
    } else {
        alert(result.error);
    }
}

function closeReader() {
    document.getElementById('reader-modal').classList.remove('active');
    // Очищаем iframe при закрытии
    document.getElementById('pdf-viewer').src = '';
}

// Загрузка пользователей для обмена
async function loadUsersForTrade() {
    const container = document.getElementById('users-list');
    const users = await callAPI('get_users_for_trade');
    
    if (users.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>👥 Пока нет других пользователей</h3>
                <p>Дождитесь, пока другие пользователи зарегистрируются и возьмут книги</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = users.map(user => `
        <div class="user-card">
            <h3>👤 ${user.username}</h3>
            <div class="user-books">
                ${user.books.length > 0 
                    ? user.books.map(book => `
                        <div class="book-item">
                            📚 ${book.title} — ${book.author}
                        </div>
                    `).join('')
                    : '<p style="color: #999;">У пользователя пока нет книг</p>'
                }
            </div>
            ${user.books.length > 0 
                ? `<button onclick="openTradeModal(${user.id}, '${user.username}')">Предложить обмен</button>`
                : ''
            }
        </div>
    `).join('');
}

// Открытие модального окна обмена
async function openTradeModal(userId, username) {
    currentTradeUser = { id: userId, username: username };
    
    // Загружаем мои книги
    const myBooks = await callAPI('get_user_books');
    const myBooksSelect = document.getElementById('offer-my-book');
    myBooksSelect.innerHTML = '<option value="">Выберите книгу</option>' +
        myBooks.map(book => `<option value="${book.id}">${book.title} — ${book.author}</option>`).join('');
    
    // Загружаем книги пользователя
    const users = await callAPI('get_users_for_trade');
    const targetUser = users.find(u => u.id === userId);
    const theirBooksSelect = document.getElementById('offer-their-book');
    theirBooksSelect.innerHTML = '<option value="">Выберите книгу</option>' +
        targetUser.books.map(book => `<option value="${book.id}">${book.title} — ${book.author}</option>`).join('');
    
    document.getElementById('trade-modal').classList.add('active');
    document.getElementById('trade-error').textContent = '';
}

function closeTrade() {
    document.getElementById('trade-modal').classList.remove('active');
    currentTradeUser = null;
}

// Отправка предложения обмена
async function submitTradeOffer() {
    const myBookId = parseInt(document.getElementById('offer-my-book').value);
    const theirBookId = parseInt(document.getElementById('offer-their-book').value);
    const errorDiv = document.getElementById('trade-error');
    
    if (!myBookId || !theirBookId) {
        errorDiv.textContent = 'Выберите обе книги';
        return;
    }
    
    const result = await callAPI('create_trade_offer', currentTradeUser.id, myBookId, theirBookId);
    
    if (result.success) {
        closeTrade();
        alert('Предложение отправлено!');
        showSection('offers');
    } else {
        errorDiv.textContent = result.error;
    }
}

// Загрузка предложений
async function loadOffers() {
    loadIncomingOffers();
    loadOutgoingOffers();
}

async function loadIncomingOffers() {
    const container = document.getElementById('incoming-offers');
    const offers = await callAPI('get_pending_offers');
    
    if (offers.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>📭 Нет входящих предложений</h3>
                <p>Когда вам предложат обмен, он появится здесь</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = offers.map(offer => `
        <div class="offer-card">
            <div class="offer-header">
                <span class="offer-user">От: ${offer.from_username}</span>
                <span class="offer-status ${offer.status}">${getStatusText(offer.status)}</span>
            </div>
            <div class="offer-body">
                <div class="offer-book">
                    <strong>Вам предлагают:</strong><br>
                    📚 ${offer.offered_book_title}<br>
                    <em>${offer.offered_book_author}</em>
                </div>
                <div class="offer-arrow">⇄</div>
                <div class="offer-book">
                    <strong>Взамен на:</strong><br>
                    📚 ${offer.requested_book_title}<br>
                    <em>${offer.requested_book_author}</em>
                </div>
            </div>
            ${offer.status === 'pending' ? `
                <div class="offer-actions">
                    <button class="accept-btn" onclick="acceptOffer(${offer.id})">Принять</button>
                    <button class="reject-btn" onclick="rejectOffer(${offer.id})">Отклонить</button>
                </div>
            ` : ''}
        </div>
    `).join('');
}

async function loadOutgoingOffers() {
    const container = document.getElementById('outgoing-offers');
    const offers = await callAPI('get_sent_offers');
    
    if (offers.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <h3>📤 Нет исходящих предложений</h3>
                <p>Предложите обмен другим пользователям</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = offers.map(offer => `
        <div class="offer-card">
            <div class="offer-header">
                <span class="offer-user">Кому: ${offer.to_username}</span>
                <span class="offer-status ${offer.status}">${getStatusText(offer.status)}</span>
            </div>
            <div class="offer-body">
                <div class="offer-book">
                    <strong>Вы предлагаете:</strong><br>
                    📚 ${offer.offered_book_title}<br>
                    <em>${offer.offered_book_author}</em>
                </div>
                <div class="offer-arrow">⇄</div>
                <div class="offer-book">
                    <strong>Взамен на:</strong><br>
                    📚 ${offer.requested_book_title}<br>
                    <em>${offer.requested_book_author}</em>
                </div>
            </div>
        </div>
    `).join('');
}

function showOffersTab(tab) {
    if (tab === 'incoming') {
        document.getElementById('incoming-offers').classList.remove('hidden');
        document.getElementById('outgoing-offers').classList.add('hidden');
    } else {
        document.getElementById('incoming-offers').classList.add('hidden');
        document.getElementById('outgoing-offers').classList.remove('hidden');
    }
    
    document.querySelectorAll('.offers-tabs .tab-btn').forEach((btn, i) => {
        btn.classList.toggle('active', (i === 0 && tab === 'incoming') || (i === 1 && tab === 'outgoing'));
    });
}

async function acceptOffer(offerId) {
    const result = await callAPI('accept_trade', offerId);
    
    if (result.success) {
        alert('Обмен выполнен успешно!');
        loadOffers();
        loadMyBooks();
    } else {
        alert(result.error);
    }
}

async function rejectOffer(offerId) {
    const result = await callAPI('reject_trade', offerId);
    
    if (result.success) {
        loadOffers();
    } else {
        alert(result.error);
    }
}

function getStatusText(status) {
    const statuses = {
        'pending': 'Ожидает',
        'accepted': 'Принято',
        'rejected': 'Отклонено'
    };
    return statuses[status] || status;
}

// Закрытие модальных окон по клику вне их
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('active');
    }
}

// Инициализация при загрузке
window.addEventListener('DOMContentLoaded', async () => {
    console.log('='.repeat(50));
    console.log('📚 Приложение "Книжная полка" загружено');
    console.log('='.repeat(50));
    
    // Ждем инициализации pywebview
    console.log('Ожидание инициализации pywebview...');
    const ready = await waitForPywebview();
    
    console.log('Проверка окружения:');
    console.log('- pywebview доступен:', typeof pywebview !== 'undefined');
    
    if (typeof pywebview !== 'undefined') {
        console.log('- pywebview.api доступен:', typeof pywebview.api !== 'undefined');
        if (typeof pywebview.api !== 'undefined') {
            console.log('- Доступные методы API:', Object.keys(pywebview.api));
            console.log('✅ Приложение готово к работе!');
        }
    }
    
    if (!ready) {
        console.error('⚠️ ВНИМАНИЕ: pywebview не обнаружен!');
        console.error('Убедитесь, что приложение запущено через: python main.py');
        
        // Показываем предупреждение на странице
        const authContainer = document.querySelector('.auth-container');
        if (authContainer) {
            const warning = document.createElement('div');
            warning.style.cssText = 'background: #e74c3c; color: white; padding: 15px; border-radius: 8px; margin-bottom: 20px; text-align: center;';
            warning.innerHTML = '<strong>⚠️ ОШИБКА</strong><br>Приложение запущено некорректно!<br>Запустите через: <code>python main.py</code>';
            authContainer.insertBefore(warning, authContainer.firstChild);
        }
    }
    
    console.log('='.repeat(50));
});
