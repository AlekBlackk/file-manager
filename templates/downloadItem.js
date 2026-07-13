function downloadItem() {
    if (!currentItemName) return;
    
    // Просто перенаправляем браузер по ссылке скачивания
    // encodeURIComponent нужен, чтобы названия с пробелами и русскими буквами работали корректно
    window.location.href = `/api/download/${encodeURIComponent(currentItemName)}`;
    
    closeContextMenu();
}
