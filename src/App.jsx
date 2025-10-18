import React, { Suspense, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls, useGLTF, Html } from '@react-three/drei';
import * as THREE from 'three';

// --- IMPORT YOUR MODEL ---
import modelPath from './assets/model.glb';

/**
 * --- UI Overlay for Context Loss ---
 */
function ContextLossOverlay() {
  const overlayStyle = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    color: 'white',
    fontFamily: 'sans-serif',
    fontSize: '1.5em',
    textAlign: 'center',
    zIndex: 100,
  };

  return (
    <div style={overlayStyle}>
      <p>
        Rendering context lost.
        <br />
        Attempting to restore...
      </p>
    </div>
  );
}

/**
 * --- Helper to log camera position ---
 */
function CameraHelper() {
  const { camera } = useThree();
  useFrame(() => {
    const pos = camera.position;
    console.log(`[${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)}]`);
  });
  return null;
}


/**
 * --- This hook manages keyboard input ---
 */
function useInputControls() {
  const [movement, setMovement] = useState({
    forward: false,
    backward: false,
    left: false,
    right: false,
  });

  useEffect(() => {
    const handleKey = (e, value) => {
      e.preventDefault();
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          setMovement((m) => ({ ...m, forward: value }));
          break;
        case 'KeyS':
        case 'ArrowDown':
          setMovement((m) => ({ ...m, backward: value }));
          break;
        case 'KeyA':
        case 'ArrowLeft':
          setMovement((m) => ({ ...m, left: value }));
          break;
        case 'KeyD':
        case 'ArrowRight':
          setMovement((m) => ({ ...m, right: value }));
          break;
      }
    };

    const onKeyDown = (e) => handleKey(e, true);
    const onKeyUp = (e) => handleKey(e, false);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return movement;
}


/**
 * --- Player Movement Controller (Fly/Ghost Mode) ---
 */
const PLAYER_SPEED = 5;
const MAX_HEIGHT = 2.5; // Approx 170cm in meters
const MIN_HEIGHT = 2.5; // Set a minimum height to avoid going through the floor
function PlayerController() {
  const { camera } = useThree();
  const input = useInputControls();
  const forward = useRef(new THREE.Vector3()).current;
  const right = useRef(new THREE.Vector3()).current;
  const moveDirection = useRef(new THREE.Vector3()).current;

  useFrame((state, delta) => {
    camera.getWorldDirection(forward);
    // We keep this normalized to allow flying
    forward.normalize();
    right.crossVectors(forward, camera.up);

    moveDirection.set(0, 0, 0);
    if (input.forward) moveDirection.add(forward);
    if (input.backward) moveDirection.sub(forward);
    if (input.left) moveDirection.sub(right);
    if (input.right) moveDirection.add(right);

    if (moveDirection.length() > 0) {
      moveDirection.normalize().multiplyScalar(PLAYER_SPEED * delta);
    }

    camera.position.add(moveDirection);

    // --- Height constraints ---
    // This checks the camera's height every frame and clamps it.
    if (camera.position.y > MAX_HEIGHT) {
      camera.position.y = MAX_HEIGHT;
    }
    if (camera.position.y < MIN_HEIGHT) {
      camera.position.y = MIN_HEIGHT;
    }
  });
  return null;
}

/**
 * --- The Model component (no physics) ---
 */
function Model() {
  const { scene } = useGLTF(modelPath);
  return <primitive object={scene} />;
}

/**
 * --- The Ground Plane (optional, no physics) ---
 */
function GroundPlane() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
      <planeGeometry args={[100, 100]} />
      <meshStandardMaterial color="#666" />
    </mesh>
  );
}


/**
 * --- The main App component ---
 */
export default function App() {
  const [contextLost, setContextLost] = useState(false);
  // Adjusted the starting height to be within the new limit
  const startPosition = [8.92, 2.5, 6.56];

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      {contextLost && <ContextLossOverlay />}
      <Canvas
        camera={{ fov: 60, position: startPosition }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (event) => {
            event.preventDefault();
            setContextLost(true);
            console.log('WebGL context lost.');
          });
          gl.domElement.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
            console.log('WebGL context restored.');
          });
        }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 5]} intensity={1.5} />

        <Suspense fallback={<Html center>Loading Scene...</Html>}>
          <Model />
          <GroundPlane />
        </Suspense>

        <PointerLockControls />
        <CameraHelper />
        <PlayerController />
      </Canvas>
    </div>
  );
}

