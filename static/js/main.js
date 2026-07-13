let currentPath = '';
let itemToDelete = null;
let isDeletingAll = false;
let isBulkDeleting = false;
let itemToRename = null;
let currentSort = 'name_asc';
let sortField = 'name';
let sortDir = 'asc';
let currentMode = 'files';

// --- MULTI-SELECT LOGIC (UPDATED WITH SHIFT) ---
let selectedItems = new Set();
let lastSelectedIndex = -1; // Запоминаем последний клик для Shift

function toggleSelection(name, checkbox, index, event, type = 'file') {
    // Получаем текущие элементы в зависимости от того, где был клик (в списке файлов или в сетке папок)
    // Если кликнули по папке (grid), то работаем с .file-card (исключая кнопку создания папки)
    // Если по файлу (list) - то с .list-row

    // Определяем контекст по типу элемента, на котором произошел клик
    const isFolder = type === 'folder';
    const selector = isFolder ? '.file-card.searchable-item' : '.list-row';
    const items = document.querySelectorAll(selector);

    // Логика выделения с Shift
    if (event && event.shiftKey && lastSelectedIndex !== -1 && lastSelectedType === type) {
        const start = Math.min(lastSelectedIndex, index);
        const end = Math.max(lastSelectedIndex, index);

        // Определяем состояние (выделяем или снимаем)
        let shouldSelect;
        if (event.target.type === 'checkbox') {
            shouldSelect = checkbox.checked;
        } else {
            shouldSelect = !selectedItems.has(name);
        }

        for (let i = start; i <= end; i++) {
            const item = items[i];
            if (!item) continue;

            const itemName = item.getAttribute('data-name');
            const itemCheckbox = item.querySelector('.item-checkbox');

            if (shouldSelect) {
                selectedItems.add(itemName);
                if (itemCheckbox) itemCheckbox.checked = true;
                item.classList.add('selected');
            } else {
                selectedItems.delete(itemName);
                if (itemCheckbox) itemCheckbox.checked = false;
                item.classList.remove('selected');
            }
        }
    } else {
        // Обычный клик
        if (selectedItems.has(name)) {
            selectedItems.delete(name);
            if (checkbox) checkbox.checked = false;
            // Визуальное обновление будет в updateSelectionUI, но можно и тут для мгновенности
        } else {
            selectedItems.add(name);
            if (checkbox) checkbox.checked = true;
        }
        lastSelectedIndex = index;
        lastSelectedType = type; // Запоминаем тип последнего выбранного элемента
    }
    updateSelectionUI();
}

function toggleSelectAll(mainCheckbox) {
    // Если мы в режиме "файлы", то выбираем ТОЛЬКО файлы (которые в .list-row), игнорируя папки (.file-card)
    // В режиме корзины все элементы - это .list-row, поэтому там выберется всё (что логично)
    let selector = '.list-row .item-checkbox';

    // Если вдруг пользователь захочет, чтобы в корзине тоже выбирались только файлы (хотя там визуально всё список),
    // то можно добавить проверку currentMode. Но пока делаем так:
    // Папки в "Моих файлах" имеют класс .file-card, файлы - .list-row.
    const checkboxes = document.querySelectorAll(selector);

    // Важно: если мы снимаем выделение, то мы должны снять выделение СО ВСЕХ, или только с тех, что в списке?
    // Обычно "Снять выделение" (uncheck) должно убирать всё.
    // Но если чекбокс в заголовке отвечает только за файлы, то он и снимать должен только с файлов?
    // Сделаем так:
    // 1. При включении (checked = true) - выделяем только .list-row
    // 2. При выключении (checked = false) - снимаем выделение с тех же .list-row
    // (Папки, если были выделены отдельно, останутся выделенными? Или нет?
    //  Стандартное поведение "Select All" в таблице - управлять строками таблицы.
    //  Поэтому не будем трогать папки вообще).

    if (mainCheckbox.checked) {
        checkboxes.forEach(cb => {
            cb.checked = true;
            selectedItems.add(cb.dataset.name);
        });
    } else {
        checkboxes.forEach(cb => {
            cb.checked = false;
            selectedItems.delete(cb.dataset.name);
        });
    }
    updateSelectionUI();
}

function updateSelectionUI() {
    document.querySelectorAll('.file-card, .list-row').forEach(el => {
        const name = el.getAttribute('data-name');
        const checkbox = el.querySelector('.item-checkbox');

        if (selectedItems.has(name)) {
            el.classList.add('selected');
            if (checkbox) checkbox.checked = true;
        } else {
            el.classList.remove('selected');
            if (checkbox) checkbox.checked = false;
        }
    });

    const toolbar = document.getElementById('bulkToolbar');
    const countLabel = document.getElementById('bulkCount');

    if (selectedItems.size > 0) {
        toolbar.classList.add('active');
        countLabel.textContent = `Выбрано: ${selectedItems.size}`;

        // Кнопка восстановления
        const restoreBtn = document.getElementById('bulkRestoreBtn');
        if (restoreBtn) {
            restoreBtn.style.display = (currentMode === 'trash') ? 'flex' : 'none';
        }

        // Меняем текст кнопки удаления
        const delBtn = toolbar.querySelector('.bulk-btn.delete');
        // По запросу пользователя: "Удалить навсегда (переименуй в Удалить)"
        // Так что текст "Удалить" теперь универсален
        delBtn.innerHTML = '<i class="fa-solid fa-trash"></i> Удалить';
    } else {
        toolbar.classList.remove('active');
        const selectAll = document.getElementById('selectAllCheckbox');
        if (selectAll) selectAll.checked = false;
    }
}

function clearSelection() {
    selectedItems.clear();
    lastSelectedIndex = -1;
    updateSelectionUI();
}

// --- BULK ACTIONS (UPDATED) ---
async function bulkDelete() {
    if (selectedItems.size === 0) return;
    openDeleteModal(null, false, true);
}

async function performBulkDelete() {
    if (currentMode === 'trash') {
        const items = Array.from(selectedItems);
        for (const name of items) {
            await fetch('/api/trash/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: name })
            });
        }
        clearSelection();
        loadFiles(true); // Silent reload
    } else {
        try {
            const res = await fetch('/api/bulk_delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ names: Array.from(selectedItems), path: currentPath })
            });
            const result = await res.json();
            if (result.success) {
                clearSelection();
                loadFiles(true); // Silent reload
            } else { alert('Ошибка: ' + result.message); }
        } catch (e) { alert('Ошибка сети'); }
    }
}

async function bulkDownload() {
    const btn = document.querySelector('.bulk-btn');
    const oldText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> ...';

    // В корзине путь = .trash
    const downloadPath = currentMode === 'trash' ? '.trash' : currentPath;

    try {
        const res = await fetch('/api/bulk_download', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ names: Array.from(selectedItems), path: downloadPath })
        });

        if (res.ok) {
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = "archive.zip";
            document.body.appendChild(a);
            a.click();
            a.remove();
            clearSelection();
        } else { alert('Ошибка создания архива'); }
    } catch (e) { alert('Ошибка сети'); }
    finally { btn.innerHTML = oldText; }
}

async function bulkRestore() {
    const btn = document.getElementById('bulkRestoreBtn');
    const oldHtml = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> ...';

    try {
        const res = await fetch('/api/trash/bulk_restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ names: Array.from(selectedItems) })
        });
        const result = await res.json();

        if (result.success) {
            clearSelection();
            loadFiles(true); // Silent reload
        } else {
            alert('Ошибка: ' + (result.message || JSON.stringify(result.errors)));
        }
    } catch (e) { alert('Ошибка сети'); }
    finally { btn.innerHTML = oldHtml; }
}

// --- MAIN LOGIC ---

function setMode(mode, element) {
    currentMode = mode;
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    element.classList.add('active');

    const uploadBtns = document.querySelectorAll('.btn-upload, .btn-create-folder');
    const fileInput = document.getElementById('fileInput');
    const folderSectionTitle = document.querySelector('.section-title');
    const filesSectionTitle = document.querySelectorAll('.section-title')[1];

    if (mode === 'trash') {
        currentPath = '';
        uploadBtns.forEach(btn => btn.style.display = 'none');
        fileInput.disabled = true;
        if (folderSectionTitle) folderSectionTitle.style.display = 'none';
        if (filesSectionTitle) filesSectionTitle.style.display = 'none';
    } else {
        // Сбрасываем путь в корень при нажатии на "Мои файлы"
        currentPath = '';
        uploadBtns.forEach(btn => btn.style.display = 'flex');
        fileInput.disabled = false;
        if (folderSectionTitle) {
            folderSectionTitle.style.display = 'block';
            folderSectionTitle.textContent = 'Папки';
        }
        if (filesSectionTitle) filesSectionTitle.style.display = 'block';
    }
    clearSelection();
    loadFiles();
}

async function loadFiles(background = false) {
    // Показываем лоадер только если это не фоновая загрузка (например, при переключении папок, но не при сортировке или создании папки)
    // background = true означает "тихую" загрузку без спиннера и очистки контента
    if (!background) {
        showLoading();
    }

    renderBreadcrumbs();
    updateBackButton();
    const sortParam = `${sortField}_${sortDir}`;

    let url = (currentMode === 'trash')
        ? `/api/trash/list?sort=${sortParam}`
        : `/api/files?path=${encodeURIComponent(currentPath)}&sort=${sortParam}`;

    try {
        const response = await fetch(url);
        const data = await response.json();
        renderContent(data);
        if (data.storage) updateStorageUI(data.storage);
    } catch (error) {
        console.error(error);
        document.getElementById('fileList').innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--danger-color);">Ошибка загрузки</div>';
    }
}

function showLoading() {
    const folderGrid = document.getElementById('folderGrid');
    const fileList = document.getElementById('fileList');

    // Очищаем текущий контент или показываем скелетон/спиннер
    folderGrid.innerHTML = '';
    fileList.innerHTML = `
        <div style="display: flex; justify-content: center; align-items: center; padding: 3rem; color: var(--text-secondary);">
            <i class="fa-solid fa-spinner fa-spin" style="font-size: 2rem;"></i>
        </div>
    `;
}

let overwriteResolver = null;
function showOverwriteModal(filename) {
    document.getElementById('overwriteMsg').innerHTML = `Файл <b style="color:var(--text-main)">"${filename}"</b> уже существует.<br>Хотите перезаписать его?`;
    document.getElementById('overwriteModal').classList.add('active');
    return new Promise(resolve => { overwriteResolver = resolve; });
}
function resolveOverwrite(choice) {
    document.getElementById('overwriteModal').classList.remove('active');
    if (overwriteResolver) overwriteResolver(choice);
}
async function checkFileExists(filename) {
    try {
        const res = await fetch('/api/check_exists', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: filename, path: currentPath }) });
        const data = await res.json();
        return data.exists;
    } catch (e) { return false; }
}

async function handleFiles(files) {
    if (files.length === 0) return;
    openUploadWidget();
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (currentMode === 'files') {
            const exists = await checkFileExists(file.name);
            if (exists) {
                const shouldOverwrite = await showOverwriteModal(file.name);
                if (!shouldOverwrite) continue;
            }
        }
        await uploadSingleFile(file);
    }
    loadFiles();
}

function setSort(field) {
    if (sortField === field) {
        sortDir = (sortDir === 'asc') ? 'desc' : 'asc';
    } else {
        sortField = field;
        sortDir = 'asc';
    }
    updateSortIcons();
    // Передаем true, чтобы не показывать спиннер и не очищать список (бесшовная сортировка)
    loadFiles(true);
}

function updateSortIcons() {
    document.querySelectorAll('.sortable-header').forEach(el => {
        el.classList.remove('active');
        el.querySelector('.sort-icon').className = 'fa-solid sort-icon';
    });
    const activeHeader = document.getElementById(`header-${sortField}`);
    if (activeHeader) {
        activeHeader.classList.add('active');
        activeHeader.querySelector('.sort-icon').className = `fa-solid fa-arrow-${sortDir === 'asc' ? 'up' : 'down'} sort-icon`;
    }
}

function updateStorageUI(storage) {
    if (!storage) return;
    const fill = document.getElementById('storageFill');
    fill.style.width = storage.percent + '%';
    document.getElementById('storagePercent').textContent = storage.percent + '%';
    document.getElementById('storageText').textContent = `${storage.used} из ${storage.total}`;
    if (storage.percent > 90) fill.classList.add('danger'); else fill.classList.remove('danger');
}

function formatDate(timestamp) {
    const date = new Date(timestamp * 1000);
    const now = new Date();
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    if (date.toDateString() === now.toDateString()) return `Сегодня, ${hours}:${minutes}`;
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return `Вчера, ${hours}:${minutes}`;
    const day = date.getDate().toString().padStart(2, '0');
    const months = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
    return `${day} ${months[date.getMonth()]}, ${date.getFullYear()}`;
}

function openFolder(folderName) {
    if (currentMode === 'trash') return;
    clearSelection();
    currentPath = currentPath ? `${currentPath}/${folderName}` : folderName;
    loadFiles();
}
function goUp() {
    if (!currentPath) return;
    clearSelection();
    const parts = currentPath.split('/'); parts.pop(); currentPath = parts.join('/'); loadFiles();
}
function updateBackButton() { document.getElementById('backBtn').style.display = currentPath ? 'flex' : 'none'; }
function navigateTo(index) {
    if (index === -1) currentPath = ''; else currentPath = currentPath.split('/').slice(0, index + 1).join('/');
    clearSelection();
    loadFiles();
}

function renderBreadcrumbs() {
    const breadcrumbs = document.getElementById('breadcrumbs');
    breadcrumbs.style.display = 'flex';

    if (currentMode === 'trash') {
        breadcrumbs.innerHTML = '<span class="crumb active"><i class="fa-solid fa-trash"></i> Корзина</span>';
        return;
    }

    let html = `<span class="crumb ${currentPath === '' ? 'active' : ''}" onclick="navigateTo(-1)">
                    <i class="fa-solid fa-folder-open"></i> Мои файлы
                </span>`;

    if (currentPath) {
        const parts = currentPath.split('/');
        parts.forEach((part, index) => {
            html += `<span class="crumb-separator">/</span>`;
            const isActive = index === parts.length - 1;
            html += `<span class="crumb ${isActive ? 'active' : ''}" onclick="navigateTo(${index})">${part}</span>`;
        });
    }
    breadcrumbs.innerHTML = html;
}

function getFileType(filename) {
    if (/\.(jpg|jpeg|png|gif|webp)$/i.test(filename)) return 'image';
    if (/\.(mp4|mov|avi|webm)$/i.test(filename)) return 'video';
    if (/\.(mp3|wav|ogg)$/i.test(filename)) return 'audio';
    return 'other';
}

function downloadFolder(event, folderName) {
    event.stopPropagation();
    const url = `/api/download_folder?name=${encodeURIComponent(folderName)}&path=${encodeURIComponent(currentPath)}`;
    window.location.href = url;
}

// --- RENDER CONTENT (UPDATED) ---
function renderContent(data) {
    const folderGrid = document.getElementById('folderGrid');
    const fileList = document.getElementById('fileList');
    const deleteAllBtn = document.getElementById('deleteAllBtn');
    const selectAllCheckbox = document.getElementById('selectAllCheckbox');

    folderGrid.innerHTML = '';
    if (selectAllCheckbox) selectAllCheckbox.checked = false;

    const hasItems = (data.files && data.files.length > 0) || (data.folders && data.folders.length > 0);

    if (hasItems) {
        deleteAllBtn.style.display = 'inline-flex';
        if (currentMode === 'trash') {
            deleteAllBtn.innerHTML = '<i class="fa-solid fa-trash-arrow-up"></i> Удалить все';
            deleteAllBtn.onclick = openEmptyTrashModal;
        } else {
            deleteAllBtn.innerHTML = '<i class="fa-solid fa-trash-can"></i> Удалить все';
            deleteAllBtn.onclick = openDeleteAllModal;
        }
    } else {
        deleteAllBtn.style.display = 'none';
    }

    if (currentMode === 'files') {
        const addFolderCard = `
            <div class="file-card add-folder-card" onclick="openCreateFolderModal()">
                <i class="fa-solid fa-plus icon-plus-folder"></i>
                <div class="file-name">Новая папка</div>
            </div>
        `;
        const foldersHtml = data.folders.map((folder, index) => `
            <div class="file-card searchable-item folder-card" data-name="${folder.name}" data-type="folder" onclick="openFolder('${folder.name}')">
                <input type="checkbox" class="file-checkbox item-checkbox" data-name="${folder.name}" onclick="event.stopPropagation(); toggleSelection('${folder.name}', this, ${index}, event, 'folder')">
                <div class="folder-controls">
                    <i class="fa-solid fa-pen folder-btn edit" onclick="openRenameModal(event, '${folder.name}')"></i>
                    <i class="fa-solid fa-download folder-btn download" onclick="downloadFolder(event, '${folder.name}')"></i>
                    <i class="fa-solid fa-trash folder-btn delete" onclick="deleteFolder(event, '${folder.name}')"></i>
                </div>
                <i class="fa-solid fa-folder icon-folder file-icon"></i>
                <div class="file-name">${folder.name}</div>
                <div class="file-meta">${folder.count} элем.</div>
            </div>
        `).join('');
        folderGrid.innerHTML = addFolderCard + foldersHtml;
    }

    let listHtml = '';

    // Папки в корзине (ТЕПЕРЬ С ЧЕКБОКСАМИ И ИНДЕКСОМ)
    if (currentMode === 'trash') {
        listHtml += data.folders.map((folder, index) => `
            <div class="list-row searchable-item" data-name="${folder.name}" data-type="folder" onclick="toggleSelection('${folder.name}', this.querySelector('.item-checkbox'), ${index}, event)">
                <div style="display:flex; justify-content:center;">
                    <input type="checkbox" class="file-checkbox item-checkbox" data-name="${folder.name}" onclick="event.stopPropagation(); toggleSelection('${folder.name}', this, ${index}, event)">
                </div>
                <div class="file-cell-name">
                    <i class="fa-solid fa-folder icon-folder"></i>
                    ${folder.name}
                </div>
                <div style="color: var(--text-secondary); font-size: 0.85rem;" title="${new Date(folder.date * 1000).toLocaleString()}">${formatDate(folder.date)}</div>
                <div style="color: var(--text-secondary); font-size: 0.85rem;">-</div>
                <div class="actions-cell" onclick="event.stopPropagation()">
                    <i class="fa-solid fa-trash-arrow-up action-btn btn-restore" title="Восстановить" onclick="restoreFromTrash('${folder.name}')"></i>
                    <i class="fa-solid fa-ban action-btn btn-delete" title="Удалить" onclick="openDeleteModal('${folder.name}', false)"></i>
                </div>
            </div>
        `).join('');
    }

    const folderCount = currentMode === 'trash' ? data.folders.length : 0;

    // Файлы (ТЕПЕРЬ С ЧЕКБОКСАМИ ВЕЗДЕ)
    listHtml += data.files.map((file, index) => {
        const realIndex = index + folderCount;
        const type = getFileType(file.name);
        const nameHtml = (type !== 'other' && currentMode === 'files')
            ? `<span class="image-link" onclick="previewFile('${file.name}', '${type}')">${file.name}</span>`
            : file.name;

        let actionsHtml = '';
        if (currentMode === 'files') {
            actionsHtml = `
                <i class="fa-solid fa-pen action-btn btn-edit" title="Переименовать" onclick="openRenameModal(event, '${file.name}')"></i>
                <i class="fa-solid fa-link action-btn btn-share" title="Ссылка" onclick="shareFile('${file.name}')"></i>
                <i class="fa-solid fa-download action-btn btn-download" title="Скачать" onclick="downloadFile('${file.name}')"></i>
                <i class="fa-solid fa-trash action-btn btn-delete" title="Удалить" onclick="openDeleteModal('${file.name}', false)"></i>
            `;
        } else {
            actionsHtml = `
                <i class="fa-solid fa-trash-arrow-up action-btn btn-restore" title="Восстановить" onclick="restoreFromTrash('${file.name}')"></i>
                <i class="fa-solid fa-ban action-btn btn-delete" title="Удалить навсегда" onclick="openDeleteModal('${file.name}', false)"></i>
            `;
        }

        return `
        <div class="list-row searchable-item" data-name="${file.name}" data-type="file" onclick="toggleSelection('${file.name}', this.querySelector('.item-checkbox'), ${realIndex}, event)">
            <div style="display:flex; justify-content:center;">
                <input type="checkbox" class="file-checkbox item-checkbox" data-name="${file.name}" onclick="event.stopPropagation(); toggleSelection('${file.name}', this, ${realIndex}, event)">
            </div>
            <div class="file-cell-name"><i class="fa-solid ${file.icon}"></i>${nameHtml}</div>
            <div style="color: var(--text-secondary); font-size: 0.85rem;" title="${new Date(file.date * 1000).toLocaleString()}">${formatDate(file.date)}</div>
            <div style="color: var(--text-secondary); font-size: 0.85rem;">${file.size_str}</div>
            <div class="actions-cell" onclick="event.stopPropagation()">${actionsHtml}</div>
        </div>
    `}).join('');

    fileList.innerHTML = listHtml;

    if (!hasItems) fileList.innerHTML = '<div style="padding: 2rem; text-align: center; color: #9ca3af;">Пусто</div>';

    updateSelectionUI();
}

const uploadWidget = document.getElementById('uploadWidget');
const uploadList = document.getElementById('uploadList');
const widgetHeader = document.getElementById('uploadWidgetHeader');
let isDragging = false;
let startX, startY, initialLeft, initialTop;

widgetHeader.addEventListener('mousedown', (e) => {
    isDragging = true;
    startX = e.clientX; startY = e.clientY;
    const rect = uploadWidget.getBoundingClientRect();
    uploadWidget.style.bottom = 'auto'; uploadWidget.style.right = 'auto';
    uploadWidget.style.left = rect.left + 'px'; uploadWidget.style.top = rect.top + 'px';
    initialLeft = rect.left; initialTop = rect.top;
});
document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX; const dy = e.clientY - startY;
    uploadWidget.style.left = `${initialLeft + dx}px`; uploadWidget.style.top = `${initialTop + dy}px`;
});
document.addEventListener('mouseup', () => isDragging = false);

function openUploadWidget() { uploadWidget.classList.add('active'); uploadList.innerHTML = ''; }
function closeUploadWidget(e) { if (e) e.stopPropagation(); uploadWidget.classList.remove('active'); }

const dropZone = document.getElementById('dropZone');
const mainContent = document.querySelector('.main-content');
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(name => dropZone.addEventListener(name, (e) => { e.preventDefault(); e.stopPropagation() }, false));
dropZone.addEventListener('dragenter', () => { if (currentMode === 'files') mainContent.classList.add('drag-active'); }, false);
dropZone.addEventListener('dragleave', (e) => { if (!e.relatedTarget || !mainContent.contains(e.relatedTarget)) mainContent.classList.remove('drag-active'); }, false);
dropZone.addEventListener('drop', (e) => {
    mainContent.classList.remove('drag-active');
    if (currentMode === 'files') handleFiles(e.dataTransfer.files);
}, false);
function handleInputChange(e) { const files = Array.from(e.target.files); handleFiles(files); e.target.value = ''; }

function uploadSingleFile(file) {
    return new Promise((resolve, reject) => {
        const item = document.createElement('div');
        item.className = 'upload-item';
        item.innerHTML = `<div class="upload-info"><span class="upload-filename">${file.name}</span><span class="upload-status">0%</span></div><div class="progress-track"><div class="progress-bar-fill"></div></div>`;
        uploadList.appendChild(item);
        const xhr = new XMLHttpRequest();
        const formData = new FormData();
        formData.append('file', file);
        formData.append('path', currentPath);
        xhr.upload.onprogress = function (e) {
            if (e.lengthComputable) {
                const percentComplete = Math.round((e.loaded / e.total) * 100);
                item.querySelector('.progress-bar-fill').style.width = percentComplete + '%';
                item.querySelector('.upload-status').textContent = percentComplete + '%';
            }
        };
        xhr.onload = function () {
            if (xhr.status === 200) { item.classList.add('success'); item.querySelector('.upload-status').textContent = 'Готово'; resolve(); }
            else { item.classList.add('error'); item.querySelector('.upload-status').textContent = 'Ошибка'; resolve(); }
        };
        xhr.onerror = function () { item.classList.add('error'); item.querySelector('.upload-status').textContent = 'Сбой сети'; resolve(); };
        xhr.open('POST', '/api/upload', true);
        xhr.send(formData);
    });
}

function previewFile(filename, type) {
    const fullRelPath = currentPath ? `${currentPath}/${filename}` : filename;
    const url = `/api/download/${encodeURIComponent(fullRelPath)}?preview=true`;
    const img = document.getElementById('previewImage');
    const vid = document.getElementById('previewVideo');
    const aud = document.getElementById('previewAudio');
    img.classList.remove('active'); vid.classList.remove('active'); aud.classList.remove('active');
    vid.pause(); aud.pause();
    if (type === 'image') { img.src = url; img.classList.add('active'); }
    else if (type === 'video') { vid.src = url; vid.classList.add('active'); vid.play(); }
    else if (type === 'audio') { aud.src = url; aud.classList.add('active'); aud.play(); }
    document.getElementById('previewDownloadBtn').onclick = () => downloadFile(filename);
    document.getElementById('previewShareBtn').onclick = () => shareFile(filename);
    document.getElementById('previewModal').classList.add('active');
}

function closePreview() {
    document.getElementById('previewVideo').pause();
    document.getElementById('previewAudio').pause();
    document.getElementById('previewModal').classList.remove('active');
    setTimeout(() => { document.getElementById('previewImage').src = ''; document.getElementById('previewVideo').src = ''; document.getElementById('previewAudio').src = ''; }, 200);
}

function openRenameModal(event, name) { if (event) event.stopPropagation(); itemToRename = name; const input = document.getElementById('renameInput'); input.value = name; document.getElementById('renameModal').classList.add('active'); input.focus(); }
function closeRenameModal() { document.getElementById('renameModal').classList.remove('active'); itemToRename = null; }
function handleRenameEnter(e) { if (e.key === 'Enter') confirmRename(); }
async function confirmRename() {
    const newName = document.getElementById('renameInput').value;
    if (!newName || !itemToRename || newName === itemToRename) { closeRenameModal(); return; }
    try {
        const res = await fetch('/api/rename', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ old_name: itemToRename, new_name: newName, path: currentPath }) });
        if ((await res.json()).success) {
            closeRenameModal();
            loadFiles(true); // Silent reload
        } else { alert('Ошибка переименования'); }
    } catch (e) { alert('Ошибка сети'); }
}

function openCreateFolderModal() { document.getElementById('newFolderName').value = ''; document.getElementById('createFolderModal').classList.add('active'); document.getElementById('newFolderName').focus(); }
function closeCreateFolderModal() { document.getElementById('createFolderModal').classList.remove('active'); }
function handleEnter(e) { if (e.key === 'Enter') createFolder(); }
async function createFolder() {
    const name = document.getElementById('newFolderName').value;
    if (!name) return;
    try {
        const res = await fetch('/api/create_folder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, path: currentPath }) });
        const result = await res.json();
        if (result.success) {
            closeCreateFolderModal();
            // Используем background=true, чтобы не мигать интерфейсом (спиннером)
            loadFiles(true);
        } else { alert('Ошибка: ' + result.message); }
    } catch (e) { alert('Ошибка сети'); }
}

function shareFile(filename) {
    const fullRelPath = currentPath ? `${currentPath}/${filename}` : filename;
    const url = window.location.origin + '/api/download/' + encodeURIComponent(fullRelPath);

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url)
            .then(() => showToast())
            .catch(() => fallbackCopyTextToClipboard(url));
    } else {
        fallbackCopyTextToClipboard(url);
    }
}

function fallbackCopyTextToClipboard(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    textArea.style.top = "0";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
        document.execCommand('copy');
        showToast();
    } catch (err) {
        alert('Не удалось скопировать ссылку');
    }
    document.body.removeChild(textArea);
}
function downloadFile(filename) { const fullRelPath = currentPath ? `${currentPath}/${filename}` : filename; window.location.href = `/api/download/${encodeURIComponent(fullRelPath)}`; }
function deleteFolder(event, folderName) { event.stopPropagation(); openDeleteModal(folderName, false); }

function openDeleteModal(name, isAll, isBulk = false) {
    itemToDelete = name;
    isDeletingAll = isAll;
    isBulkDeleting = isBulk;

    const title = document.getElementById('modalTitle');
    const desc = document.getElementById('modalDesc');

    if (isBulk) {
        const count = selectedItems.size;
        title.textContent = 'Удалить выбранное?';
        if (currentMode === 'trash') {
            desc.innerHTML = `Выбрано объектов: <b>${count}</b>.<br>Они будут удалены <b>НАВСЕГДА</b>.`;
        } else {
            desc.innerHTML = `Выбрано объектов: <b>${count}</b>.<br>Они будут перемещены в корзину.`;
        }
    } else if (currentMode === 'trash') {
        if (isAll) { title.textContent = 'Очистить корзину?'; desc.innerHTML = 'Все файлы в корзине будут удалены <b>НАВСЕГДА</b>.'; }
        else { title.textContent = 'Удалить навсегда?'; desc.textContent = 'Этот объект будет удалён безвозвратно.'; }
    } else {
        if (isAll) { title.textContent = 'Очистить файлы?'; desc.innerHTML = 'Вы удалите <b>все ФАЙЛЫ</b> в текущей папке. Папки останутся.'; }
        else { title.textContent = 'Удалить объект?'; desc.textContent = 'Объект будет перемещён в корзину.'; }
    }
    document.getElementById('deleteModal').classList.add('active');
}

function openDeleteAllModal() { openDeleteModal(null, true); }
function openEmptyTrashModal() { openDeleteModal(null, true); }
function closeDeleteModal() { document.getElementById('deleteModal').classList.remove('active'); }

async function confirmDelete() {
    if (isBulkDeleting) {
        await performBulkDelete();
        closeDeleteModal();
        return;
    }
    let url = '';
    let body = {};

    if (currentMode === 'trash') {
        if (isDeletingAll) { url = '/api/trash/empty'; }
        else { url = '/api/trash/delete'; body = { name: itemToDelete }; }
    } else {
        if (isDeletingAll) { url = '/api/delete_all'; body = { path: currentPath }; }
        else {
            const fullRelPath = currentPath ? `${currentPath}/${itemToDelete}` : itemToDelete;
            url = '/api/delete'; body = { name: fullRelPath };
        }
    }

    try {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const result = await res.json();
        if (result.success) {
            closeDeleteModal();
            loadFiles(true); // Silent reload
        } else { alert(result.message || "Ошибка"); }
    } catch (e) { alert("Ошибка сети"); }
}

async function restoreFromTrash(filename) {
    try {
        const res = await fetch('/api/trash/restore', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: filename })
        });
        if ((await res.json()).success) loadFiles(true); // Silent reload
    } catch (e) { alert("Ошибка восстановления"); }
}

function showToast() {
    const toast = document.getElementById("toast");
    toast.classList.add("show");
    setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}
function filterFiles() { const query = document.getElementById('searchInput').value.toLowerCase(); document.querySelectorAll('.searchable-item').forEach(item => { const name = item.getAttribute('data-name').toLowerCase(); item.style.display = name.includes(query) ? (item.classList.contains('file-card') ? 'flex' : 'grid') : 'none'; }); }

function setSidebarOpen(isOpen) {
    document.body.classList.toggle('sidebar-open', isOpen);
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) sidebarToggle.setAttribute('aria-expanded', String(isOpen));
}

function initSidebarNavigation() {
    const sidebarToggle = document.getElementById('sidebarToggle');
    const sidebarScrim = document.getElementById('sidebarScrim');

    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            setSidebarOpen(!document.body.classList.contains('sidebar-open'));
        });
    }
    if (sidebarScrim) sidebarScrim.addEventListener('click', () => setSidebarOpen(false));

    document.querySelectorAll('.nav-item').forEach((item) => {
        item.addEventListener('click', () => {
            if (window.matchMedia('(max-width: 768px)').matches) setSidebarOpen(false);
        });
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') setSidebarOpen(false);
    });
}

document.addEventListener('DOMContentLoaded', () => {
    updateSortIcons();
    loadFiles();
    initTheme();
    initSidebarNavigation();
});


// --- THEME LOGIC ---
function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        updateThemeIcon(true);
    }
}

function toggleTheme() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    updateThemeIcon(isDark);
}

function updateThemeIcon(isDark) {
    const btn = document.getElementById('themeToggleBtn');
    if (isDark) {
        btn.innerHTML = '<i class="fa-solid fa-sun"></i>';
    } else {
        btn.innerHTML = '<i class="fa-solid fa-moon"></i>';
    }
}

// --- CONTEXT MENU LOGIC ---
let contextTarget = null;
let contextType = null;

document.addEventListener('contextmenu', (e) => {
    const item = e.target.closest('.searchable-item');
    // Контекстное меню работает в обоих режимах
    if (item) {
        e.preventDefault();
        const name = item.getAttribute('data-name');

        // Логика выделения при ПКМ
        // Если кликнули по файлу, который НЕ выделен -> снимаем выделение со всех и выделяем этот
        if (!selectedItems.has(name)) {
            clearSelection();
            selectedItems.add(name);
            item.classList.add('selected');
            const checkbox = item.querySelector('.item-checkbox');
            if (checkbox) checkbox.checked = true;
            updateSelectionUI();
        }
        // Если кликнули по уже выделенному -> ничего не меняем (оставляем мультивыделение)

        contextTarget = name;
        contextType = item.getAttribute('data-type');

        const menu = document.getElementById('contextMenu');
        const restoreBtn = document.getElementById('ctx-restore');
        const downloadBtn = document.getElementById('ctx-download');
        const renameBtn = document.getElementById('ctx-rename');
        const deleteBtn = document.querySelector('#contextMenu .menu-item.delete');

        // Настройка видимости пунктов
        if (currentMode === 'trash') {
            restoreBtn.style.display = 'flex';
            renameBtn.style.display = 'none';
            // В корзине скачивание архива работает через bulkDownload, одиночное - через downloadFile
            // Оставим кнопку 'Скачать', она будет работать
            downloadBtn.style.display = 'flex';

            // Текст удаления
            deleteBtn.innerHTML = '<i class="fa-solid fa-ban"></i> Удалить';
        } else {
            restoreBtn.style.display = 'none';
            renameBtn.style.display = 'flex';
            downloadBtn.style.display = 'flex';
            deleteBtn.innerHTML = '<i class="fa-solid fa-trash"></i> Удалить';
        }

        // Позиционирование
        let x = e.clientX;
        let y = e.clientY;

        // Проверка границ экрана
        const winWidth = window.innerWidth;
        const winHeight = window.innerHeight;
        const menuWidth = 200;
        const menuHeight = 150;

        if (x + menuWidth > winWidth) x -= menuWidth;
        if (y + menuHeight > winHeight) y -= menuHeight;

        menu.style.left = `${x}px`;
        menu.style.top = `${y}px`;
        menu.classList.add('active');
    } else {
        // Если клик не по файлу, скрываем меню (если открыто)
        const menu = document.getElementById('contextMenu');
        if (menu) menu.classList.remove('active');
    }
});

document.addEventListener('click', (e) => {
    const menu = document.getElementById('contextMenu');
    if (menu && menu.classList.contains('active')) {
        menu.classList.remove('active');
    }
});

function menuDownload() {
    if (!contextTarget) return;

    // Если выбрано много файлов и целевой файл входит в выборку -> массовое скачивание
    if (selectedItems.size > 1 && selectedItems.has(contextTarget)) {
        bulkDownload();
        return;
    }

    if (contextType === 'folder') {
        // Эмулируем событие для downloadFolder
        downloadFolder({ stopPropagation: () => { } }, contextTarget);
    } else {
        downloadFile(contextTarget);
    }
}

function menuRename() {
    if (!contextTarget) return;
    openRenameModal(null, contextTarget);
}

function menuRestore() {
    if (!contextTarget) return;

    // Если выбрано много файлов и целевой файл входит в выборку -> массовое восстановление
    if (selectedItems.size > 1 && selectedItems.has(contextTarget)) {
        bulkRestore();
        return;
    }

    restoreFromTrash(contextTarget);
}

function menuDelete() {
    if (!contextTarget) return;

    // Если выбрано много файлов и целевой файл входит в выборку -> массовое удаление
    if (selectedItems.size > 1 && selectedItems.has(contextTarget)) {
        bulkDelete();
        return;
    }

    openDeleteModal(contextTarget, false);
}
