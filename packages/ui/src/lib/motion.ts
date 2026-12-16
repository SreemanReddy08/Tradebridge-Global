'use client';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';

let registered = false;
/** Registers GSAP plugins once (client only). */
export function registerGsap(): typeof gsap {
  if (!registered && typeof window !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger, useGSAP);
    gsap.defaults({ ease: 'power3.out', duration: 0.8 });
    registered = true;
  }
  return gsap;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Motion tokens shared by every animation so the product moves consistently. */
export const motion = {
  ease: { out: 'power3.out', inOut: 'power2.inOut', expo: 'expo.out' },
  duration: { fast: 0.2, base: 0.45, slow: 0.8, cinematic: 1.2 },
  stagger: { tight: 0.04, base: 0.08, loose: 0.14 },
} as const;

export { gsap, ScrollTrigger, useGSAP };
