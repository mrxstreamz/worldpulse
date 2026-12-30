import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { feature, mesh } from 'topojson-client';
import { geoEquirectangular, geoGraticule10, geoPath } from 'd3-geo';
import landData from 'world-atlas/countries-110m.json';
import { categories, type Story } from './types';
import type { Feature, FeatureCollection, Geometry } from 'geojson';

export type GlobeControls = { zoom: (factor: number) => void; reset: () => void };
type Props = {
  stories: Story[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  controlsRef: RefObject<GlobeControls | null>;
};

const radius = 1;
function position(lat: number, lng: number, r: number) {
  const a = lat * Math.PI / 180, b = lng * Math.PI / 180;
  return new THREE.Vector3(r * Math.cos(a) * Math.cos(b), r * Math.sin(a), -r * Math.cos(a) * Math.sin(b));
}
function earthTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const ocean = ctx.createLinearGradient(0, 0, 0, 1024);
  ocean.addColorStop(0, '#172d43'); ocean.addColorStop(.48, '#102b40'); ocean.addColorStop(1, '#12263b');
  ctx.fillStyle = ocean; ctx.fillRect(0, 0, 2048, 1024);
  const projection = geoEquirectangular().scale(2048 / (2 * Math.PI)).translate([1024, 512]);
  const path = geoPath(projection, ctx);
  const topology = landData as any;
  const countries = feature(topology, topology.objects.countries) as unknown as FeatureCollection;
  const land = ctx.createLinearGradient(0, 0, 0, 1024);
  land.addColorStop(0, '#537b7c'); land.addColorStop(.5, '#355d61'); land.addColorStop(1, '#44656a');
  ctx.beginPath(); path(countries as FeatureCollection<Geometry>); ctx.fillStyle = land; ctx.fill();
  ctx.beginPath(); path(geoGraticule10()); ctx.strokeStyle = 'rgba(130,180,200,.16)'; ctx.lineWidth = .8; ctx.stroke();
  ctx.beginPath(); path(mesh(topology, topology.objects.countries, (a, b) => a !== b) as any);
  ctx.strokeStyle = 'rgba(155,199,193,.50)'; ctx.lineWidth = 1.15; ctx.stroke();
  ctx.beginPath(); path(countries as FeatureCollection<Geometry>);
  ctx.strokeStyle = 'rgba(139,191,183,.38)'; ctx.lineWidth = .7; ctx.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(.12, 'rgba(255,255,255,.95)');
  g.addColorStop(.28, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export default function Globe({ stories, selectedId, onSelect, controlsRef }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const selectRef = useRef(onSelect);
  const selectedRef = useRef(selectedId);
  const focusRef = useRef<((id: string) => void) | null>(null);
  selectRef.current = onSelect;
  selectedRef.current = selectedId;

  useEffect(() => {
    const container = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      container.classList.add('webgl-unavailable');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-label', 'Interactive globe. Use the story list to select news.');
    container.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, .1, 50);
    const initial = position(22, 12, 3.55);
    camera.position.copy(initial);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.enablePan = false;
    controls.minDistance = 1.65; controls.maxDistance = 5.8;
    controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    controls.autoRotateSpeed = .28;
    const stopRotation = () => { controls.autoRotate = false; };
    controls.addEventListener('start', stopRotation);
    const texture = earthTexture(), glow = glowTexture();
    const earthMaterial = new THREE.MeshPhongMaterial({ map: texture, shininess: 12, specular: 0x183447 });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), earthMaterial);
    scene.add(earth);
    const atmosphereMaterial = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: `varying vec3 vNormal; varying vec3 vView;
        void main() { vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal); vView = normalize(-p.xyz);
        gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec3 vNormal; varying vec3 vView;
        void main() { float rim = pow(1.0 - abs(dot(vNormal, vView)), 3.4);
        gl_FragColor = vec4(0.15, 0.55, 0.95, rim * 0.58); }`,
      side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(1.035, 96, 64), atmosphereMaterial);
    scene.add(atmosphere);
    scene.add(new THREE.AmbientLight(0xb8d4ec, 1.8));
    const light = new THREE.DirectionalLight(0xfff2db, 2.2);
    light.position.set(3, 4, 5); scene.add(light);
    const rimLight = new THREE.DirectionalLight(0x4b97ff, .7);
    rimLight.position.set(-4, 1, -3); scene.add(rimLight);

    const markerGroup = new THREE.Group(); scene.add(markerGroup);
    const hitTargets: THREE.Object3D[] = [];
    const markerInfo: { pos: THREE.Vector3; ids: string[]; ring: THREE.Mesh; label: HTMLDivElement | null }[] = [];
    const grouped = new Map<string, { lat: number; lng: number; name: string; ids: string[]; color: string }>();
    for (const story of stories) for (const loc of story.locations) {
      const key = loc.name;
      if (!grouped.has(key)) grouped.set(key, { ...loc, ids: [], color: categories[story.category].color });
      grouped.get(key)!.ids.push(story.id);
    }
    const labelHost = labels.current!;
    labelHost.replaceChildren();
    let labelCount = 0;
    for (const point of grouped.values()) {
      const pos = position(point.lat, point.lng, 1.012);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(.015, 16, 12),
        new THREE.MeshBasicMaterial({ color: point.color }));
      dot.position.copy(pos); dot.userData.id = point.ids[0]; markerGroup.add(dot); hitTargets.push(dot);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, color: point.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      sprite.position.copy(pos); sprite.scale.set(.16, .16, 1); markerGroup.add(sprite);
      const ring = new THREE.Mesh(new THREE.RingGeometry(.024, .029, 32),
        new THREE.MeshBasicMaterial({ color: point.color, transparent: true, opacity: .72, side: THREE.DoubleSide }));
      ring.position.copy(pos); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pos.clone().normalize());
      markerGroup.add(ring);
      let label: HTMLDivElement | null = null;
      if (labelCount < 4) {
        label = document.createElement('div'); label.className = 'map-label';
        label.textContent = point.name + (point.ids.length > 1 ? ` · ${point.ids.length}` : '');
        label.style.setProperty('--marker-color', point.color); labelHost.appendChild(label); labelCount++;
      }
      markerInfo.push({ pos, ids: point.ids, ring, label });
    }
    const raycaster = new THREE.Raycaster();
    raycaster.params.Sprite = { ...raycaster.params.Sprite };
    const pointer = new THREE.Vector2();
    let downX = 0, downY = 0;
    function pick(event: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(hitTargets);
      if (!hits.length) return null;
      // A marker on the far side is occluded by the planet.
      const hit = hits[0];
      const globeHit = raycaster.intersectObject(earth)[0];
      return !globeHit || hit.distance < globeHit.distance ? hit.object.userData.id as string : null;
    }
    const onDown = (e: PointerEvent) => { downX = e.clientX; downY = e.clientY; stopRotation(); };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) < 5) {
        const id = pick(e); if (id) selectRef.current(id);
      }
    };
    const onMove = (e: PointerEvent) => { renderer.domElement.style.cursor = pick(e) ? 'pointer' : 'grab'; };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointermove', onMove);
    let focusTarget: THREE.Vector3 | null = null;
    focusRef.current = (id) => {
      const marker = markerInfo.find(m => m.ids.includes(id));
      if (marker) { stopRotation(); focusTarget = marker.pos.clone().normalize().multiplyScalar(3.55); }
    };
    controlsRef.current = {
      zoom: (factor) => {
        stopRotation(); camera.position.multiplyScalar(factor);
        camera.position.setLength(THREE.MathUtils.clamp(camera.position.length(), controls.minDistance, controls.maxDistance));
      },
      reset: () => { focusTarget = initial.clone(); controls.autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches; },
    };
    const resize = () => {
      const w = container.clientWidth, h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
    };
    const observer = new ResizeObserver(resize); observer.observe(container); resize();
    let frame = 0;
    const projected = new THREE.Vector3(), view = new THREE.Vector3();
    const animate = () => {
      frame = requestAnimationFrame(animate);
      if (focusTarget) {
        camera.position.lerp(focusTarget, .09);
        if (camera.position.distanceTo(focusTarget) < .015) focusTarget = null;
      }
      controls.update();
      for (const m of markerInfo) {
        const active = !!selectedRef.current && m.ids.includes(selectedRef.current);
        m.ring.scale.setScalar(active ? 1.6 : 1);
        if (m.label) {
          view.copy(camera.position).normalize();
          const visible = m.pos.clone().normalize().dot(view) > .32;
          projected.copy(m.pos).project(camera);
          m.label.style.display = visible && Math.abs(projected.x) < .88 && Math.abs(projected.y) < .85 ? 'block' : 'none';
          m.label.style.left = `${(projected.x + 1) * 50}%`;
          m.label.style.top = `${(1 - projected.y) * 50}%`;
        }
      }
      renderer.render(scene, camera);
    };
    animate();
    if (selectedRef.current) focusRef.current(selectedRef.current);
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); controls.dispose();
      focusRef.current = null; controlsRef.current = null;
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointermove', onMove);
      scene.traverse(obj => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          materials.forEach(m => m.dispose());
        }
      });
      texture.dispose(); glow.dispose(); renderer.dispose(); renderer.domElement.remove(); labelHost.replaceChildren();
    };
  }, [stories, controlsRef]);
  useEffect(() => { if (selectedId) focusRef.current?.(selectedId); }, [selectedId]);
  return <><div className="globe-canvas" ref={host} /><div className="globe-labels" ref={labels} /></>;
}
