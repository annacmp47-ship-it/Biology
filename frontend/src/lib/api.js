import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  timeout: 120000,
});

export const SUBJECT_COLORS = [
  "#A7D4B6", // botanica
  "#F7E1A0", // chimica
  "#F4A698", // anatomia
  "#A3C4D9", // genetica
  "#D6C4E0", // fisiologia
  "#F2C6B4",
  "#C8E0B4",
  "#E0CFA0",
];

export const ASSETS = {
  leaf: "https://static.prod-images.emergentagent.com/jobs/6c6364f7-a64c-48d5-ab49-c3c12d54171f/images/3962eb3a2c0a9ee1ba6103efd5ca1f4f4730a5950e0c97f3d524182276c25042.png",
  fox: "https://static.prod-images.emergentagent.com/jobs/6c6364f7-a64c-48d5-ab49-c3c12d54171f/images/5707cfd9cb552b9df340976c0cfb502abf96ae85b97a69e46456e531ad5ee130.png",
  snail: "https://static.prod-images.emergentagent.com/jobs/6c6364f7-a64c-48d5-ab49-c3c12d54171f/images/e824c7cd0b97dbe389f6b0ae90470365c324f18cfaac7205726198ec985eec6b.png",
  frog: "https://static.prod-images.emergentagent.com/jobs/6c6364f7-a64c-48d5-ab49-c3c12d54171f/images/5f4279325c6ea75a623eb6bc5604d0a4b0c2f55483bcaebfd587b6f418021a8d.png",
};
