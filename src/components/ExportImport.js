export function exportData () {
  const data = {
    smokeEvents: JSON.parse(localStorage.getItem('smokeEvents') || '[]'),
    smokeEventsTaxed: JSON.parse(localStorage.getItem('smokeEventsTaxed') || '[]')
  };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'smoke-history.json';
  link.click();
  URL.revokeObjectURL(url);
}

export function importDataFromFile (file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject('No file selected');
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target.result);
        // Handle both old format (array) and new format (object with smokeEvents and smokeEventsTaxed)
        if (Array.isArray(json)) {
          localStorage.setItem('smokeEvents', JSON.stringify(json));
          localStorage.setItem('smokeEventsTaxed', JSON.stringify([]));
        } else {
          localStorage.setItem('smokeEvents', JSON.stringify(json.smokeEvents || []));
          localStorage.setItem('smokeEventsTaxed', JSON.stringify(json.smokeEventsTaxed || []));
        }
        resolve(true);
      } catch (err) {
        reject('Invalid JSON file');
      }
    };
    reader.onerror = () => reject('File reading error');
    reader.readAsText(file);
  });
}
