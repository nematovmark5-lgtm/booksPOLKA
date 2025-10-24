import webview
import sys
from pathlib import Path
from database import Database
from api import API

class BookshelfApp:
    def __init__(self):
        print("Инициализация приложения...")
        self.db = Database()
        self.api = API(self.db)
        self.current_user = None
        print("База данных и API готовы")
        
    def run(self):
        # Получаем абсолютный путь к папке ui
        base_path = Path(__file__).parent.resolve()
        ui_path = base_path / 'ui' / 'index.html'
        
        print(f"Базовая директория: {base_path}")
        print(f"Путь к UI: {ui_path}")
        
        if not ui_path.exists():
            print(f"ОШИБКА: Файл {ui_path} не найден!")
            sys.exit(1)
        
        print("Создание окна приложения...")
        # Создаем окно приложения
        window = webview.create_window(
            'Книжная полка',
            str(ui_path),
            js_api=self.api,
            width=1200,
            height=800,
            resizable=True,
            text_select=True
        )
        print("Запуск webview...")
        webview.start(debug=True)

if __name__ == '__main__':
    try:
        print("="*50)
        print("📚 Запуск приложения 'Книжная полка'")
        print("="*50)
        app = BookshelfApp()
        app.run()
    except Exception as e:
        print(f"ОШИБКА при запуске: {e}")
        import traceback
        traceback.print_exc()
        input("Нажмите Enter для выхода...")
