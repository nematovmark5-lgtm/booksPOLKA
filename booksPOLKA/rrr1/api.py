import json
import os
import base64
from pathlib import Path

class API:
    def __init__(self, database):
        self.db = database
        self.current_user = None
    
    def register(self, username, password):
        result = self.db.register_user(username, password)
        return json.dumps(result)
    
    def login(self, username, password):
        result = self.db.login_user(username, password)
        if result['success']:
            self.current_user = result['user']
        return json.dumps(result)
    
    def logout(self):
        self.current_user = None
        return json.dumps({'success': True})
    
    def get_current_user(self):
        return json.dumps(self.current_user)
    
    def get_available_books(self):
        books = self.db.get_available_books()
        # Возвращаем без полного контента для списка
        books_list = [{
            'id': b['id'],
            'title': b['title'],
            'author': b['author'],
            'pages': b['pages'],
            'description': b['description'],
            'pdf_file': b.get('pdf_file')
        } for b in books]
        return json.dumps(books_list)
    
    def get_user_books(self):
        if not self.current_user:
            return json.dumps([])
        books = self.db.get_user_books(self.current_user['id'])
        # Возвращаем без полного контента для списка
        books_list = [{
            'id': b['id'],
            'title': b['title'],
            'author': b['author'],
            'pages': b['pages'],
            'description': b['description'],
            'pdf_file': b.get('pdf_file'),
            'acquired_at': b['acquired_at'].isoformat() if b.get('acquired_at') else None
        } for b in books]
        return json.dumps(books_list)
    
    def take_book(self, book_id):
        if not self.current_user:
            return json.dumps({'success': False, 'error': 'Необходимо войти в систему'})
        success, message = self.db.take_book(self.current_user['id'], book_id)
        return json.dumps({'success': success, 'message': message})
    
    def return_book(self, book_id):
        """Вернуть книгу на общую полку"""
        if not self.current_user:
            return json.dumps({'success': False, 'error': 'Необходимо войти в систему'})
        success = self.db.return_book(self.current_user['id'], book_id)
        if success:
            return json.dumps({'success': True, 'message': 'Книга успешно возвращена'})
        else:
            return json.dumps({'success': False, 'error': 'Ошибка возврата книги'})
    
    def get_users_for_trade(self):
        if not self.current_user:
            return json.dumps([])
        users = self.db.get_all_users_with_books(self.current_user['id'])
        
        # Для каждого пользователя получаем его книги
        result = []
        for user in users:
            books = self.db.get_user_books_for_trade(user['id'])
            # Конвертируем datetime в строку для книг
            books_list = [{
                'id': b['id'],
                'title': b['title'],
                'author': b['author'],
                'pages': b['pages'],
                'description': b['description']
            } for b in books]
            
            result.append({
                'id': user['id'],
                'username': user['username'],
                'book_count': user['book_count'],
                'books': books_list
            })
        
        return json.dumps(result)
    
    def get_user_books_for_trade(self, user_id):
        """Получить книги пользователя для обмена"""
        if not self.current_user:
            return json.dumps([])
        books = self.db.get_user_books_for_trade(user_id)
        # Конвертируем datetime в строку
        books_list = [{
            'id': b['id'],
            'title': b['title'],
            'author': b['author'],
            'pages': b['pages'],
            'description': b['description'],
            'pdf_file': b.get('pdf_file'),
            'acquired_at': b['acquired_at'].isoformat() if b.get('acquired_at') else None
        } for b in books]
        return json.dumps(books_list)
    
    def create_trade_offer(self, to_user_id, offered_book_id, requested_book_id):
        if not self.current_user:
            return json.dumps({'success': False, 'error': 'Необходимо войти в систему'})
        success = self.db.create_trade_offer(
            self.current_user['id'],
            to_user_id,
            offered_book_id,
            requested_book_id
        )
        if success:
            return json.dumps({'success': True, 'message': 'Предложение обмена отправлено'})
        else:
            return json.dumps({'success': False, 'error': 'Ошибка создания предложения'})
    
    def get_pending_offers(self):
        if not self.current_user:
            return json.dumps([])
        offers = self.db.get_pending_offers(self.current_user['id'])
        return json.dumps(offers)
    
    def get_sent_offers(self):
        if not self.current_user:
            return json.dumps([])
        offers = self.db.get_sent_offers(self.current_user['id'])
        return json.dumps(offers)
    
    def accept_trade(self, offer_id):
        if not self.current_user:
            return json.dumps({'success': False, 'error': 'Необходимо войти в систему'})
        success = self.db.accept_trade(offer_id, self.current_user['id'])
        if success:
            return json.dumps({'success': True, 'message': 'Обмен успешно завершен'})
        else:
            return json.dumps({'success': False, 'error': 'Ошибка при обмене'})
    
    def reject_trade(self, offer_id):
        if not self.current_user:
            return json.dumps({'success': False, 'error': 'Необходимо войти в систему'})
        success = self.db.reject_trade(offer_id, self.current_user['id'])
        if success:
            return json.dumps({'success': True, 'message': 'Предложение отклонено'})
        else:
            return json.dumps({'success': False, 'error': 'Ошибка при отклонении'})
    
    def read_book(self, book_id):
        """Получить полное содержимое книги для чтения"""
        if not self.current_user:
            return json.dumps({'success': False, 'error': 'Необходимо войти в систему'})
        
        # Проверяем, что книга принадлежит пользователю
        user_books = self.db.get_user_books(self.current_user['id'])
        book_ids = [b['id'] for b in user_books]
        
        if book_id not in book_ids:
            return json.dumps({'success': False, 'error': 'У вас нет доступа к этой книге'})
        
        book = self.db.get_book_content(book_id)
        if book:
            # Если есть PDF файл, конвертируем его в base64
            if book.get('pdf_file'):
                # PDF файлы хранятся в папке pdf_books
                pdf_path = Path(__file__).parent / 'pdf_books' / book['pdf_file']
                if pdf_path.exists():
                    try:
                        # Читаем PDF файл и конвертируем в base64
                        with open(pdf_path, 'rb') as pdf_file:
                            pdf_data = pdf_file.read()
                            pdf_base64 = base64.b64encode(pdf_data).decode('utf-8')
                        
                        return json.dumps({
                            'success': True, 
                            'book': book,
                            'has_pdf': True,
                            'pdf_data': pdf_base64
                        })
                    except Exception as e:
                        return json.dumps({
                            'success': False, 
                            'error': f'Не удалось загрузить PDF: {str(e)}'
                        })
                else:
                    return json.dumps({
                        'success': False, 
                        'error': f'PDF файл не найден: {book["pdf_file"]}'
                    })
            
            # Если PDF нет, возвращаем текстовое содержимое
            return json.dumps({'success': True, 'book': book, 'has_pdf': False})
        return json.dumps({'success': False, 'error': 'Книга не найдена'})

