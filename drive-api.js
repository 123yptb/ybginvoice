// drive-api.js

const INVOICE_FOLDER_NAME = 'InvoiceApp';
let invoiceFolderId = null;

// Ensure we have the app folder in Google Drive
async function initDriveAppFolder() {
    if (!gapi.client.getToken()) return null;

    try {
        // Search for existing folder
        const response = await gapi.client.drive.files.list({
            q: `mimeType='application/vnd.google-apps.folder' and name='${INVOICE_FOLDER_NAME}' and trashed=false`,
            fields: 'files(id, name)',
            spaces: 'drive'
        });

        if (response.result.files && response.result.files.length > 0) {
            invoiceFolderId = response.result.files[0].id;
        } else {
            // Create folder if it doesn't exist
            const fileMetadata = {
                name: INVOICE_FOLDER_NAME,
                mimeType: 'application/vnd.google-apps.folder'
            };
            const createResponse = await gapi.client.drive.files.create({
                resource: fileMetadata,
                fields: 'id'
            });
            invoiceFolderId = createResponse.result.id;
        }
        return invoiceFolderId;
    } catch (err) {
        console.error("Error finding/creating app folder", err);
        return null;
    }
}

// Save invoice data to Drive
async function saveInvoiceToDrive(invoiceId, invoiceData) {
    if (!invoiceFolderId) await initDriveAppFolder();
    if (!invoiceFolderId) return false;

    const fileName = `invoice_${invoiceId}.json`;
    const fileContent = new Blob([JSON.stringify(invoiceData)], { type: 'application/json' });

    try {
        // Check if file already exists
        const searchResponse = await gapi.client.drive.files.list({
            q: `name='${fileName}' and '${invoiceFolderId}' in parents and trashed=false`,
            fields: 'files(id, name)',
            spaces: 'drive'
        });

        let fileId = null;
        if (searchResponse.result.files && searchResponse.result.files.length > 0) {
            fileId = searchResponse.result.files[0].id;
        }

        const metadata = {
            name: fileName,
            mimeType: 'application/json'
        };

        if (!fileId) {
            metadata.parents = [invoiceFolderId];
        }

        // Upload using the multipart upload approach for gapi.client.request
        const boundary = '-------314159265358979323846';
        let delimiter = "\r\n--" + boundary + "\r\n";
        let close_delim = "\r\n--" + boundary + "--";

        let reader = new FileReader();
        reader.readAsBinaryString(fileContent);

        return new Promise((resolve, reject) => {
            reader.onload = function (e) {
                let contentType = fileContent.type || 'application/octet-stream';
                let base64Data = btoa(reader.result);

                let multipartRequestBody =
                    delimiter +
                    'Content-Type: application/json\r\n\r\n' +
                    JSON.stringify(metadata) +
                    delimiter +
                    'Content-Type: ' + contentType + '\r\n' +
                    'Content-Transfer-Encoding: base64\r\n' +
                    '\r\n' +
                    base64Data +
                    close_delim;

                let requestParams = {
                    'path': fileId ? `/upload/drive/v3/files/${fileId}` : '/upload/drive/v3/files',
                    'method': fileId ? 'PATCH' : 'POST',
                    'params': { 'uploadType': 'multipart' },
                    'headers': {
                        'Content-Type': 'multipart/related; boundary="' + boundary + '"'
                    },
                    'body': multipartRequestBody
                };

                gapi.client.request(requestParams).execute(function (file) {
                    if (file && file.id) {
                        resolve(file.id);
                    } else {
                        console.error('Error uploading file', file);
                        reject(file);
                    }
                });
            };
        });

    } catch (err) {
        console.error("Error saving to Drive", err);
        return false;
    }
}

// Get list of invoices from Drive
async function listInvoicesFromDrive() {
    if (!invoiceFolderId) await initDriveAppFolder();
    if (!invoiceFolderId) return [];

    try {
        const response = await gapi.client.drive.files.list({
            q: `'${invoiceFolderId}' in parents and mimeType='application/json' and trashed=false`,
            fields: 'files(id, name, modifiedTime)',
            orderBy: 'modifiedTime desc',
            spaces: 'drive'
        });

        return response.result.files || [];
    } catch (err) {
        console.error("Error listing files from Drive", err);
        return [];
    }
}

// Load a specific invoice from Drive
async function loadInvoiceFromDrive(fileId) {
    try {
        const response = await gapi.client.drive.files.get({
            fileId: fileId,
            alt: 'media'
        });
        return response.result;
    } catch (err) {
        console.error("Error reading file from Drive", err);
        return null;
    }
}
