import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color( 0x0b0d10 );

const camera = new THREE.PerspectiveCamera( 55, window.innerWidth / window.innerHeight, 0.1, 100 );
camera.position.set( 3, 2.5, 4 );

const renderer = new THREE.WebGLRenderer( { antialias: true } );
renderer.setPixelRatio( Math.min( window.devicePixelRatio, 2 ) );
renderer.setSize( window.innerWidth, window.innerHeight );
document.body.appendChild( renderer.domElement );

const controls = new OrbitControls( camera, renderer.domElement );
controls.enableDamping = true;

scene.add( new THREE.HemisphereLight( 0xbfd4ff, 0x20242b, 1.2 ) );
const key = new THREE.DirectionalLight( 0xffffff, 2.5 );
key.position.set( 4, 6, 3 );
scene.add( key );

const cube = new THREE.Mesh(
	new THREE.BoxGeometry( 1.4, 1.4, 1.4 ),
	new THREE.MeshStandardMaterial( { color: 0x4fa3ff, roughness: 0.35, metalness: 0.1 } )
);
cube.position.y = 0.7;
scene.add( cube );

const floor = new THREE.Mesh(
	new THREE.CircleGeometry( 6, 64 ),
	new THREE.MeshStandardMaterial( { color: 0x151a21, roughness: 1 } )
);
floor.rotation.x = - Math.PI / 2;
scene.add( floor );

scene.add( new THREE.GridHelper( 12, 24, 0x2a3340, 0x1b222b ) );

window.addEventListener( 'resize', () => {
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize( window.innerWidth, window.innerHeight );
} );

renderer.setAnimationLoop( ( time ) => {
	cube.rotation.x = time / 2600;
	cube.rotation.y = time / 1700;
	controls.update();
	renderer.render( scene, camera );
} );
