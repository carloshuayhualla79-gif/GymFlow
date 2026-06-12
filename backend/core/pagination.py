from rest_framework.pagination import CursorPagination as BaseCursorPagination
from rest_framework.pagination import PageNumberPagination


class CursorPagination(BaseCursorPagination):
    page_size = 25
    ordering = "-created_at"
    cursor_query_param = "cursor"


class StandardPagePagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = "page_size"
    max_page_size = 100
