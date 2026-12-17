// File summary: imageUploader.ts - Helper that sends a chosen photo to the backend upload route.

/**
 * Robust Multipart Image Uploader for React Native 0.86+ / Expo SDK 57
 * Resolves "Unsupported FormDataPart implementation" errors on iOS & Android
 * by converting local URIs to Blobs for WHATWG fetch or using XMLHttpRequest fallback.
 */
export async function uploadImageFile(
  endpointUrl: string,
  imageUri: string,
  token: string,
  fieldName: string = "image"
): Promise<any> {
  const uriParts = imageUri.split(".");
  let ext =
    uriParts[uriParts.length - 1]
      ?.toLowerCase()
      .split("?")[0] || "jpg";

  if (
    !["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(ext)
  ) {
    ext = "jpg";
  }

  let mimeType = "image/jpeg";

  if (ext === "png") mimeType = "image/png";
  else if (ext === "webp") mimeType = "image/webp";
  else if (ext === "heic") mimeType = "image/heic";
  else if (ext === "heif") mimeType = "image/heif";

  const fileName = `photo-${Date.now()}.${ext}`;

  let formData: FormData | null = null;

  try {
    const localRes = await fetch(imageUri);
    const rawBlob = await localRes.blob();
    const fileBlob = new Blob([rawBlob], {
      type: mimeType,
    });

    formData = new FormData();
    formData.append(fieldName, fileBlob, fileName);
  } catch (blobError) {
    console.warn(
      "Blob preparation failed, falling back to XMLHttpRequest:",
      blobError
    );
  }

  if (formData) {
    const response = await fetch(endpointUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: formData,
    });

    const responseText = await response.text();

    let data: any;

    try {
      data = JSON.parse(responseText);
    } catch {
      if (!response.ok) {
        throw new Error(
          `Upload failed (${response.status}): Server returned invalid response`
        );
      }

      data = {
        message: responseText,
      };
    }

    if (!response.ok) {
      throw new Error(
        data.error ||
          data.message ||
          `Upload failed with status ${response.status}`
      );
    }

    return data;
  }

  // XMLHttpRequest fallback only when Blob creation failed
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("POST", endpointUrl);
    xhr.setRequestHeader(
      "Authorization",
      `Bearer ${token}`
    );
    xhr.setRequestHeader(
      "Accept",
      "application/json"
    );

    xhr.onload = () => {
      const responseText = xhr.responseText || "";

      let response: any = {};

      try {
        response = JSON.parse(responseText);
      } catch {
        response = {
          error: responseText.startsWith("<")
            ? "Server error during upload"
            : responseText,
        };
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(response);
      } else {
        reject(
          new Error(
            response.error ||
              response.message ||
              `Upload failed with status ${xhr.status}`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          "Network request failed during image upload."
        )
      );
    };

    const fallbackFormData = new FormData();

    fallbackFormData.append(
      fieldName,
      {
        uri: imageUri,
        name: fileName,
        type: mimeType,
      } as any
    );

    xhr.send(fallbackFormData);
  });
}


export default uploadImageFile;
