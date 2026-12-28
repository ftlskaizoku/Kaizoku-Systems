declare module 'lzma' {
  const lzma: { decompress(data:number[]):number[]|string };
  export default lzma;
}
