import os
import datetime
import shutil
import zipfile
import io
from flask import Flask, render_template, request, jsonify, send_from_directory, send_file, url_for

app = Flask(__name__)

BASE_DIR = os.path.abspath("storage")
TRASH_DIR = os.path.join(BASE_DIR, ".trash")

if not os.path.exists(BASE_DIR): os.makedirs(BASE_DIR)
if not os.path.exists(TRASH_DIR): os.makedirs(TRASH_DIR)

app.config['UPLOAD_FOLDER'] = BASE_DIR

# --- HELPER FUNCTIONS ---

def safe_name(filename):
    if not filename: return None
    filename = os.path.basename(filename)
    return filename.replace('/', '').replace('\\', '')

def get_unique_name(destination, filename):
    if not os.path.exists(os.path.join(destination, filename)):
        return filename
    name, ext = os.path.splitext(filename)
    counter = 1
    while os.path.exists(os.path.join(destination, f"{name}_{counter}{ext}")):
        counter += 1
    return f"{name}_{counter}{ext}"

def get_file_icon(filename):
    ext = filename.split('.')[-1].lower() if '.' in filename else ''
    if ext in ['png', 'jpg', 'jpeg', 'gif', 'webp']: return 'icon-img fa-image'
    if ext in ['pdf']: return 'icon-pdf fa-file-pdf'
    if ext in ['zip', 'rar', '7z']: return 'icon-zip fa-file-zipper'
    if ext in ['doc', 'docx', 'txt']: return 'icon-doc fa-file-lines'
    if ext in ['mp3', 'wav', 'ogg']: return 'icon-audio fa-music'
    if ext in ['mp4', 'mov', 'avi', 'webm']: return 'icon-video fa-film'
    return 'icon-default fa-file'

def get_readable_size(size_in_bytes):
    for unit in ['B', 'KB', 'MB', 'GB']:
        if size_in_bytes < 1024.0: return f"{size_in_bytes:.1f} {unit}"
        size_in_bytes /= 1024.0
    return f"{size_in_bytes:.1f} TB"

def get_safe_path(req_path):
    if req_path is None: req_path = ''
    req_path = req_path.strip('/')
    full_path = os.path.join(BASE_DIR, req_path)
    if not os.path.commonprefix([os.path.abspath(full_path), BASE_DIR]) == BASE_DIR:
        return None
    return full_path

# --- ROUTES ---

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/files', methods=['GET'])
def list_files():
    req_path = request.args.get('path', '')
    sort_by = request.args.get('sort', 'name_asc')
    
    full_path = get_safe_path(req_path)
    if not full_path or not os.path.exists(full_path):
        return jsonify({"error": "Путь не найден"}), 404

    files_list = []
    folders_list = []
    
    try:
        with os.scandir(full_path) as entries:
            for entry in entries:
                if entry.name == '.trash': continue 

                stats = entry.stat()
                item = {
                    "name": entry.name,
                    "date": stats.st_mtime,
                    "size_str": get_readable_size(stats.st_size),
                    "size_bytes": stats.st_size,
                    "is_dir": entry.is_dir()
                }
                
                if entry.is_dir():
                    try: item['count'] = len(os.listdir(entry.path))
                    except: item['count'] = 0
                    folders_list.append(item)
                else:
                    item['icon'] = get_file_icon(entry.name)
                    files_list.append(item)
        
        # Сортировка
        folders_list.sort(key=lambda x: x['name'].lower())
        
        if sort_by == 'name_desc': files_list.sort(key=lambda x: x['name'].lower(), reverse=True)
        elif sort_by == 'date_asc': files_list.sort(key=lambda x: x['date'])
        elif sort_by == 'date_desc': files_list.sort(key=lambda x: x['date'], reverse=True)
        elif sort_by == 'size_asc': files_list.sort(key=lambda x: x['size_bytes'])
        elif sort_by == 'size_desc': files_list.sort(key=lambda x: x['size_bytes'], reverse=True)
        else: files_list.sort(key=lambda x: x['name'].lower())

        total, used, free = shutil.disk_usage(BASE_DIR)
        percent = (used / total) * 100
        storage_data = {"used": get_readable_size(used), "total": get_readable_size(total), "percent": round(percent, 1)}

    except Exception as e: return jsonify({"error": str(e)}), 500

    return jsonify({"folders": folders_list, "files": files_list, "storage": storage_data})

@app.route('/api/trash/list', methods=['GET'])
def list_trash():
    sort_by = request.args.get('sort', 'name_asc') # Получаем параметр сортировки
    
    files_list = []
    folders_list = []
    try:
        with os.scandir(TRASH_DIR) as entries:
            for entry in entries:
                stats = entry.stat()
                item = {
                    "name": entry.name,
                    "date": stats.st_mtime,
                    "size_str": get_readable_size(stats.st_size),
                    "size_bytes": stats.st_size, # Нужно для сортировки
                    "is_dir": entry.is_dir()
                }
                if entry.is_dir():
                    item['icon'] = 'icon-folder'
                    item['count'] = 0
                    folders_list.append(item)
                else:
                    item['icon'] = get_file_icon(entry.name)
                    files_list.append(item)
        
        # Применяем сортировку и к папкам, и к файлам в корзине
        if sort_by == 'name_asc':
            folders_list.sort(key=lambda x: x['name'].lower())
            files_list.sort(key=lambda x: x['name'].lower())
        elif sort_by == 'name_desc':
            folders_list.sort(key=lambda x: x['name'].lower(), reverse=True)
            files_list.sort(key=lambda x: x['name'].lower(), reverse=True)
        elif sort_by == 'date_asc':
            folders_list.sort(key=lambda x: x['date'])
            files_list.sort(key=lambda x: x['date'])
        elif sort_by == 'date_desc':
            folders_list.sort(key=lambda x: x['date'], reverse=True)
            files_list.sort(key=lambda x: x['date'], reverse=True)
        elif sort_by == 'size_asc':
            folders_list.sort(key=lambda x: x['size_bytes'])
            files_list.sort(key=lambda x: x['size_bytes'])
        elif sort_by == 'size_desc':
            folders_list.sort(key=lambda x: x['size_bytes'], reverse=True)
            files_list.sort(key=lambda x: x['size_bytes'], reverse=True)

    except Exception as e: return jsonify({"error": str(e)}), 500
    return jsonify({"folders": folders_list, "files": files_list})

@app.route('/api/check_exists', methods=['POST'])
def check_exists():
    data = request.json
    filename = safe_name(data.get('name'))
    current_path = data.get('path', '')
    upload_dir = get_safe_path(current_path)
    if not upload_dir: return jsonify({"error": "Путь не найден"}), 400
    full_path = os.path.join(upload_dir, filename)
    return jsonify({"exists": os.path.exists(full_path)})

@app.route('/api/create_folder', methods=['POST'])
def create_folder():
    data = request.json
    folder_name = safe_name(data.get('name'))
    current_path = data.get('path', '')
    if not folder_name: return jsonify({"success": False, "message": "Имя папки не указано"}), 400
    parent_dir = get_safe_path(current_path)
    if not parent_dir: return jsonify({"success": False, "message": "Ошибка пути"}), 400
    full_path = os.path.join(parent_dir, folder_name)
    try: os.makedirs(full_path, exist_ok=False); return jsonify({"success": True})
    except FileExistsError: return jsonify({"success": False, "message": "Папка уже существует"}), 400
    except Exception as e: return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/rename', methods=['POST'])
def rename_item():
    data = request.json
    old_name = data.get('old_name')
    new_name = safe_name(data.get('new_name'))
    current_path = data.get('path', '')
    if not old_name or not new_name: return jsonify({"success": False}), 400
    base_dir = get_safe_path(current_path)
    if not base_dir: return jsonify({"success": False}), 400
    old_path = os.path.join(base_dir, old_name)
    new_path = os.path.join(base_dir, new_name)
    if not os.path.exists(old_path): return jsonify({"success": False}), 404
    try: os.rename(old_path, new_path); return jsonify({"success": True})
    except Exception as e: return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/upload', methods=['POST'])
def upload_file():
    current_path = request.form.get('path', '')
    upload_dir = get_safe_path(current_path)
    if not upload_dir: return jsonify({"success": False}), 400
    if 'file' not in request.files: return jsonify({"success": False}), 400
    files = request.files.getlist('file')
    saved_count = 0
    for file in files:
        filename = safe_name(file.filename)
        if filename: file.save(os.path.join(upload_dir, filename)); saved_count += 1
    return jsonify({"success": True, "count": saved_count})

@app.route('/api/download/<path:filename>')
def download_file(filename):
    is_preview = request.args.get('preview') == 'true'
    try: return send_from_directory(app.config['UPLOAD_FOLDER'], filename, as_attachment=not is_preview)
    except FileNotFoundError: return jsonify({"error": "Файл не найден"}), 404

@app.route('/api/download_folder', methods=['GET'])
def download_folder_route():
    folder_name = request.args.get('name')
    current_path = request.args.get('path', '')
    if current_path: rel_path = os.path.join(current_path, folder_name)
    else: rel_path = folder_name
    full_path = get_safe_path(rel_path)
    if not full_path or not os.path.isdir(full_path): return jsonify({"error": "Папка не найдена"}), 404
    memory_file = io.BytesIO()
    with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(full_path):
            for file in files:
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, os.path.dirname(full_path))
                zf.write(file_path, arcname)
    memory_file.seek(0)
    return send_file(memory_file, mimetype='application/zip', as_attachment=True, download_name=f'{folder_name}.zip')

@app.route('/api/delete', methods=['POST'])
def soft_delete():
    data = request.json
    rel_path = data.get('name') 
    full_path = get_safe_path(rel_path)
    if not full_path or not os.path.exists(full_path): return jsonify({"success": False}), 404
    try:
        basename = os.path.basename(full_path)
        unique_name = get_unique_name(TRASH_DIR, basename)
        shutil.move(full_path, os.path.join(TRASH_DIR, unique_name))
        return jsonify({"success": True})
    except Exception as e: return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/delete_all', methods=['POST'])
def delete_all():
    current_path = request.json.get('path', '')
    target_dir = get_safe_path(current_path)
    if not target_dir: return jsonify({"success": False}), 400
    try:
        for filename in os.listdir(target_dir):
            file_path = os.path.join(target_dir, filename)
            # Перемещаем в корзину только файлы
            if os.path.isfile(file_path) or os.path.islink(file_path):
                unique_name = get_unique_name(TRASH_DIR, filename)
                shutil.move(file_path, os.path.join(TRASH_DIR, unique_name))
        return jsonify({"success": True})
    except Exception as e: return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/trash/restore', methods=['POST'])
def restore_item():
    data = request.json
    filename = safe_name(data.get('name'))
    source = os.path.join(TRASH_DIR, filename)
    target_dir = BASE_DIR 
    if not os.path.exists(source): return jsonify({"success": False}), 404
    try:
        unique_name = get_unique_name(target_dir, filename)
        shutil.move(source, os.path.join(target_dir, unique_name))
        return jsonify({"success": True})
    except Exception as e: return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/trash/bulk_restore', methods=['POST'])
def bulk_restore_endpoint():
    data = request.json
    names = data.get('names', [])
    success_count = 0
    errors = []
    
    for name in names:
        filename = safe_name(name)
        source = os.path.join(TRASH_DIR, filename)
        if not os.path.exists(source): continue
        
        try:
            unique_name = get_unique_name(BASE_DIR, filename)
            shutil.move(source, os.path.join(BASE_DIR, unique_name))
            success_count += 1
        except Exception as e:
            errors.append(f"{filename}: {str(e)}")
            
    return jsonify({"success": True, "count": success_count, "errors": errors})

@app.route('/api/trash/delete', methods=['POST'])
def hard_delete():
    data = request.json
    filename = safe_name(data.get('name'))
    full_path = os.path.join(TRASH_DIR, filename)
    if not os.path.commonprefix([os.path.abspath(full_path), TRASH_DIR]) == TRASH_DIR: return jsonify({"success": False}), 400
    try:
        if os.path.isdir(full_path): shutil.rmtree(full_path)
        else: os.remove(full_path)
        return jsonify({"success": True})
    except Exception as e: return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/trash/empty', methods=['POST'])
def empty_trash():
    try:
        for filename in os.listdir(TRASH_DIR):
            file_path = os.path.join(TRASH_DIR, filename)
            if os.path.isfile(file_path) or os.path.islink(file_path): os.unlink(file_path)
            elif os.path.isdir(file_path): shutil.rmtree(file_path)
        return jsonify({"success": True})
    except Exception as e: return jsonify({"success": False, "message": str(e)}), 500

@app.route('/api/bulk_delete', methods=['POST'])
def bulk_delete_endpoint():
    """Массовое удаление (в корзину)"""
    data = request.json
    names = data.get('names', []) # Список имен
    current_path = data.get('path', '')
    
    parent_dir = get_safe_path(current_path)
    if not parent_dir: return jsonify({"success": False, "message": "Ошибка пути"}), 400

    deleted_count = 0
    errors = []

    for name in names:
        filename = safe_name(name)
        full_path = os.path.join(parent_dir, filename)
        
        if not os.path.exists(full_path):
            continue

        try:
            # Перемещаем в корзину
            unique_name = get_unique_name(TRASH_DIR, filename)
            shutil.move(full_path, os.path.join(TRASH_DIR, unique_name))
            deleted_count += 1
        except Exception as e:
            errors.append(f"{filename}: {str(e)}")

    return jsonify({"success": True, "count": deleted_count, "errors": errors})

@app.route('/api/bulk_download', methods=['POST'])
def bulk_download_endpoint():
    """Массовое скачивание (ZIP)"""
    # Примечание: Для скачивания через POST в JS мы будем использовать blob
    data = request.json
    names = data.get('names', [])
    current_path = data.get('path', '')
    
    parent_dir = get_safe_path(current_path)
    if not parent_dir: return jsonify({"error": "Ошибка пути"}), 400

    memory_file = io.BytesIO()
    with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zf:
        for name in names:
            filename = safe_name(name)
            full_path = os.path.join(parent_dir, filename)
            
            if not os.path.exists(full_path): continue

            if os.path.isfile(full_path):
                zf.write(full_path, filename)
            elif os.path.isdir(full_path):
                for root, dirs, files in os.walk(full_path):
                    for file in files:
                        abs_file = os.path.join(root, file)
                        # Вычисляем относительный путь внутри архива
                        rel_path = os.path.relpath(abs_file, parent_dir)
                        zf.write(abs_file, rel_path)

    memory_file.seek(0)
    return send_file(
        memory_file, 
        mimetype='application/zip', 
        as_attachment=True, 
        download_name='files_archive.zip'
    )

if __name__ == '__main__':
    print("Сервер запущен: http://127.0.0.1:5000")
    app.run(debug=True, host='0.0.0.0')
