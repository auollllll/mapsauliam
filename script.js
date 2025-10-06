// --- Inisialisasi Peta ---
let map;
let currentMarker;
let searchMarker;

// Inisialisasi peta saat halaman dimuat
document.addEventListener('DOMContentLoaded', function() {
    initMap();
    setupEventListeners();
});

// Fungsi untuk menginisialisasi peta
function initMap() {
    // Buat peta dengan koordinat default (Jakarta)
    map = L.map('map').setView([-6.2088, 106.8456], 12);
    
    // Tambahkan tile layer dari OpenStreetMap
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    
    // Coba dapatkan lokasi pengguna saat ini
    getCurrentLocation();
}

// --- Elemen DOM ---
const locationInput = document.getElementById('locationInput');
const searchBtn = document.getElementById('searchBtn');
const currentLocationBtn = document.getElementById('currentLocationBtn');
const locationInfo = document.getElementById('locationInfo');
const closeInfoBtn = document.getElementById('closeInfoBtn');
const errorMessage = document.getElementById('errorMessage');
const loadingMessage = document.getElementById('loadingMessage');
const directionsBtn = document.getElementById('directionsBtn');
const shareBtn = document.getElementById('shareBtn');

// Elemen informasi lokasi
const locationNameEl = document.getElementById('locationName');
const addressEl = document.getElementById('address');
const coordinatesEl = document.getElementById('coordinates');
const countryEl = document.getElementById('country');

// --- Event Listeners ---
function setupEventListeners() {
    // Tombol pencarian
    searchBtn.addEventListener('click', searchLocation);
    
    // Input pencarian saat menekan Enter
    locationInput.addEventListener('keyup', function(event) {
        if (event.key === 'Enter') {
            searchLocation();
        }
    });
    
    // Tombol lokasi saat ini
    currentLocationBtn.addEventListener('click', getCurrentLocation);
    
    // Tombol tutup panel informasi
    closeInfoBtn.addEventListener('click', function() {
        locationInfo.classList.add('hidden');
    });
    
    // Tombol petunjuk arah
    directionsBtn.addEventListener('click', function() {
        if (currentMarker) {
            const lat = currentMarker.getLatLng().lat;
            const lng = currentMarker.getLatLng().lng;
            window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
        }
    });
    
    // Tombol bagikan
    shareBtn.addEventListener('click', function() {
        if (currentMarker) {
            const lat = currentMarker.getLatLng().lat;
            const lng = currentMarker.getLatLng().lng;
            const locationName = locationNameEl.textContent;
            
            if (navigator.share) {
                navigator.share({
                    title: 'Lokasi Saya',
                    text: `Lihat lokasi: ${locationName}`,
                    url: `https://www.google.com/maps/?q=${lat},${lng}`
                }).catch(err => console.log('Error sharing:', err));
            } else {
                // Fallback jika Web Share API tidak didukung
                const dummy = document.createElement('input');
                document.body.appendChild(dummy);
                dummy.value = `Lihat lokasi: ${locationName} - https://www.google.com/maps/?q=${lat},${lng}`;
                dummy.select();
                document.execCommand('copy');
                document.body.removeChild(dummy);
                
                // Tampilkan notifikasi
                showNotification('Link lokasi disalin ke clipboard!');
            }
        }
    });
}

// --- Fungsi Pencarian Lokasi ---
async function searchLocation() {
    const query = locationInput.value.trim();
    if (!query) return;
    
    // Tampilkan pesan loading
    showLoading(true);
    hideError();
    
    try {
        // Gunakan Nominatim API untuk geocoding
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`);
        const data = await response.json();
        
        if (data && data.length > 0) {
            const result = data[0];
            const lat = parseFloat(result.lat);
            const lng = parseFloat(result.lon);
            
            // Pindahkan peta ke lokasi yang dicari
            map.setView([lat, lng], 16);
            
            // Hapus marker pencarian sebelumnya jika ada
            if (searchMarker) {
                map.removeLayer(searchMarker);
            }
            
            // Tambahkan marker baru
            searchMarker = L.marker([lat, lng]).addTo(map);
            
            // Tampilkan informasi lokasi
            displayLocationInfo({
                name: result.display_name.split(',')[0],
                address: result.display_name,
                lat: lat,
                lng: lng,
                country: result.address ? result.address.country : 'Tidak diketahui'
            });
        } else {
            showError('Lokasi tidak ditemukan. Silakan coba lagi.');
        }
    } catch (error) {
        console.error('Error searching location:', error);
        showError('Terjadi kesalahan saat mencari lokasi. Silakan coba lagi.');
    } finally {
        showLoading(false);
    }
}

// --- Fungsi Mendapatkan Lokasi Saat Ini ---
function getCurrentLocation() {
    if (navigator.geolocation) {
        showLoading(true);
        hideError();
        
        navigator.geolocation.getCurrentPosition(
            function(position) {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                
                // Pindahkan peta ke lokasi pengguna
                map.setView([lat, lng], 16);
                
                // Hapus marker lokasi saat ini sebelumnya jika ada
                if (currentMarker) {
                    map.removeLayer(currentMarker);
                }
                
                // Tambahkan marker baru dengan ikon khusus
                currentMarker = L.marker([lat, lng], {
                    icon: L.icon({
                        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
                        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                        iconSize: [25, 41],
                        iconAnchor: [12, 41],
                        popupAnchor: [1, -34],
                        shadowSize: [41, 41]
                    })
                }).addTo(map);
                
                // Dapatkan informasi alamat menggunakan reverse geocoding
                reverseGeocode(lat, lng);
            },
            function(error) {
                console.error('Error getting location:', error);
                showError('Tidak dapat mengakses lokasi Anda. Pastikan izin lokasi diaktifkan.');
                showLoading(false);
            }
        );
    } else {
        showError('Browser Anda tidak mendukung geolocation.');
    }
}

// --- Fungsi Reverse Geocoding ---
async function reverseGeocode(lat, lng) {
    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
        const data = await response.json();
        
        if (data) {
            displayLocationInfo({
                name: data.display_name.split(',')[0],
                address: data.display_name,
                lat: lat,
                lng: lng,
                country: data.address ? data.address.country : 'Tidak diketahui'
            });
        }
    } catch (error) {
        console.error('Error reverse geocoding:', error);
        showError('Terjadi kesalahan saat mendapatkan informasi lokasi.');
    } finally {
        showLoading(false);
    }
}

// --- Fungsi Menampilkan Informasi Lokasi ---
function displayLocationInfo(location) {
    locationNameEl.textContent = location.name;
    addressEl.textContent = location.address;
    coordinatesEl.textContent = `${location.lat.toFixed(6)}°, ${location.lng.toFixed(6)}°`;
    countryEl.textContent = location.country;
    
    locationInfo.classList.remove('hidden');
}

// --- Fungsi Bantuan ---
function showLoading(show) {
    if (show) {
        loadingMessage.classList.remove('hidden');
    } else {
        loadingMessage.classList.add('hidden');
    }
}

function showError(message) {
    errorMessage.querySelector('p').textContent = message;
    errorMessage.classList.remove('hidden');
    
    // Sembunyikan pesan error setelah 3 detik
    setTimeout(() => {
        errorMessage.classList.add('hidden');
    }, 3000);
}

function hideError() {
    errorMessage.classList.add('hidden');
}

function showNotification(message) {
    // Buat elemen notifikasi
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: #48bb78;
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        z-index: 1002;
        transition: opacity 0.3s;
    `;
    
    document.body.appendChild(notification);
    
    // Hapus notifikasi setelah 3 detik
    setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}