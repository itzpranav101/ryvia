// decode.js : a worker. Turns WebP files into pictures beside the page, so that scrolling never waits for it.
onmessage = async ({ data: { id, blob } }) => {
  try { const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); postMessage({ id, bitmap }, [bitmap]); }
  catch { postMessage({ id }); }
};
