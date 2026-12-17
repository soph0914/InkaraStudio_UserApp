// File summary: css.d.ts - Type declaration that allows importing CSS module files.
declare module "*.module.css" {
  const classes: Record<string, string>;
  export default classes;
}

declare module "*.css";
