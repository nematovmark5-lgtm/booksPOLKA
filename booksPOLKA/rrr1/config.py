# -*- coding: utf-8 -*-
"""Конфигурация подключения к MySQL"""

# Настройки подключения к MySQL
MYSQL_CONFIG = {
    'host': 'localhost',
    'user': 'root',
    'password': '12345678',  # Замените на ваш пароль MySQL
    'database': 'bookshelf',
    'charset': 'utf8mb4',
    'collation': 'utf8mb4_unicode_ci',
    'autocommit': True,
    'pool_name': 'bookshelf_pool',
    'pool_size': 5
}
