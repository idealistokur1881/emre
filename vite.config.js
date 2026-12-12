import { defineConfig } from 'vite';

export default defineConfig( {
	// three.js kaynak klonu (three.js/) yalnızca referans içindir; tarama dışı bırakılır.
	optimizeDeps: { entries: [ 'index.html', 'src/**/*.js' ] },
	server: { watch: { ignored: [ '**/three.js/**' ] } }
} );
