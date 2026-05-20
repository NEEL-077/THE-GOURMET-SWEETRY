function getStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('user')) || null;
    } catch {
        return null;
    }
}

function setStoredUser(user) {
    localStorage.setItem('user', JSON.stringify(user));
}

function showProfileMessage(message, type = 'success') {
    const messageContainer = document.getElementById('profileMessage');
    if (!messageContainer) return;
    messageContainer.innerHTML = `
        <div class="alert alert-${type} alert-dismissible fade show" role="alert">
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        </div>
    `;
}

async function fetchUserProfile(uid) {
    const response = await fetch(`/api/users/${encodeURIComponent(uid)}`);
    const result = await response.json();
    if (!result.success) {
        throw new Error(result.error || 'Unable to load profile.');
    }
    return result.data;
}

async function fetchUserOrders(uid) {
    const response = await fetch(`/api/orders?userId=${encodeURIComponent(uid)}`);
    if (!response.ok) {
        throw new Error('Unable to load order history.');
    }
    return await response.json();
}

function renderProfile(user) {
    document.getElementById('profileName').value = user.displayName || '';
    document.getElementById('profileEmail').value = user.email || '';
    document.getElementById('profilePhone').value = user.phoneNumber || '';
    document.getElementById('addressCountry').value = user.addresses?.[0]?.country || 'India';
    document.getElementById('prefNewsletter').checked = user.preferences?.newsletter ?? true;
    document.getElementById('prefNotifications').checked = user.preferences?.notifications ?? true;
    renderSummaryCards(user);
    renderAddressList(user.addresses || []);
    renderOrderHistory(user.orders || []);
}

function renderSummaryCards(user) {
    const orderCount = user.orders?.length || 0;
    const addressCount = user.addresses?.length || 0;
    const favoriteCount = user.favorites?.length || 0;
    const newsletterEnabled = user.preferences?.newsletter ?? true;
    const notificationsEnabled = user.preferences?.notifications ?? true;

    const summaryOrderCount = document.getElementById('summaryOrderCount');
    const summaryAddressCount = document.getElementById('summaryAddressCount');
    const summaryFavoriteCount = document.getElementById('summaryFavoriteCount');
    const summaryActivityStatus = document.getElementById('summaryActivityStatus');

    if (summaryOrderCount) summaryOrderCount.textContent = `${orderCount} order${orderCount === 1 ? '' : 's'}`;
    if (summaryAddressCount) summaryAddressCount.textContent = `${addressCount} address${addressCount === 1 ? '' : 'es'}`;
    if (summaryFavoriteCount) summaryFavoriteCount.textContent = `${favoriteCount} favorite${favoriteCount === 1 ? '' : 's'}`;
    if (summaryActivityStatus) summaryActivityStatus.textContent = `${newsletterEnabled ? 'Offers on' : 'Offers off'} · ${notificationsEnabled ? 'Updates on' : 'Updates off'}`;
}

function renderOrderHistory(orders) {
    const orderHistory = document.getElementById('orderHistory');
    if (!orderHistory) return;

    if (orders.length === 0) {
        orderHistory.innerHTML = '<div class="text-center text-muted py-4">No recent orders yet. Place an order to see it here.</div>';
        return;
    }

    orderHistory.innerHTML = orders.slice(0, 4).map(order => {
        const orderStatus = order.status ? order.status.charAt(0).toUpperCase() + order.status.slice(1) : 'Pending';
        const orderDate = formatOrderDate(order.orderDate);
        const total = formatCurrency(order.totalAmount || 0);
        const itemCount = order.items?.length || 0;

        return `
            <div class="list-group-item mb-3 p-3 shadow-sm bg-white rounded-4">
                <div class="d-flex flex-column flex-sm-row justify-content-between gap-3">
                    <div>
                        <h6 class="mb-1">Order ${order.orderId}</h6>
                        <p class="mb-1 text-muted">${itemCount} item${itemCount === 1 ? '' : 's'} · ${orderStatus}</p>
                        <p class="mb-0 text-muted">Placed on ${orderDate}</p>
                    </div>
                    <div class="text-sm-end">
                        <p class="mb-1 fw-semibold">${total}</p>
                        <a href="/tracking.html?id=${encodeURIComponent(order.orderId)}" class="btn btn-sm btn-outline-primary">View details</a>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function formatOrderDate(dateString) {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) {
        return 'Unknown date';
    }
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatCurrency(value) {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
}

function renderAddressList(addresses) {
    const addressList = document.getElementById('addressList');
    const addressCount = document.getElementById('addressCount');
    if (!addressList || !addressCount) return;

    addressCount.textContent = `${addresses.length} address${addresses.length === 1 ? '' : 'es'}`;
    if (addresses.length === 0) {
        addressList.innerHTML = '<div class="text-center text-muted py-4">No saved addresses yet. Add one to use it at checkout.</div>';
        return;
    }

    addressList.innerHTML = addresses.map(address => {
        const defaultBadge = address.isDefault ? '<span class="badge bg-success ms-2">Default</span>' : '';
        return `
            <div class="list-group-item address-card mb-3 p-3 shadow-sm bg-white rounded-4">
                <div class="d-flex justify-content-between align-items-start flex-wrap gap-2">
                    <div>
                        <h5 class="mb-1">${address.type?.charAt(0).toUpperCase() + address.type?.slice(1) || 'Home'}${defaultBadge}</h5>
                        <p class="mb-1 text-muted">${address.street || ''}</p>
                        <p class="mb-1 text-muted">${address.city || ''}, ${address.state || ''} - ${address.zipCode || ''}</p>
                        <p class="mb-0 text-muted">${address.country || 'India'}</p>
                    </div>
                    <div class="btn-group btn-group-sm" role="group">
                        <button class="btn btn-outline-primary" type="button" onclick="handleEditAddress('${address._id}')">
                            <i class="bi bi-pencil"></i>
                        </button>
                        <button class="btn btn-outline-danger" type="button" onclick="handleDeleteAddress('${address._id}')">
                            <i class="bi bi-trash"></i>
                        </button>
                        ${address.isDefault ? '' : `<button class="btn btn-outline-success" type="button" onclick="handleSetDefaultAddress('${address._id}')">
                            <i class="bi bi-check-circle"></i>
                        </button>`}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function getAddressFormData() {
    return {
        type: document.querySelector('input[name="addressType"]:checked')?.value || 'home',
        street: document.getElementById('addressStreet').value.trim(),
        city: document.getElementById('addressCity').value.trim(),
        state: document.getElementById('addressState').value.trim(),
        zipCode: document.getElementById('addressZip').value.trim(),
        country: document.getElementById('addressCountry').value.trim() || 'India',
        isDefault: document.getElementById('addressDefault').checked
    };
}

function setAddressForm(address) {
    document.getElementById('editAddressId').value = address._id || '';
    document.getElementById('addressStreet').value = address.street || '';
    document.getElementById('addressCity').value = address.city || '';
    document.getElementById('addressState').value = address.state || '';
    document.getElementById('addressZip').value = address.zipCode || '';
    document.getElementById('addressCountry').value = address.country || 'India';
    document.getElementById('addressDefault').checked = address.isDefault || false;
    const selectedType = address.type || 'home';
    const typeInput = document.querySelector(`input[name="addressType"][value="${selectedType}"]`);
    if (typeInput) {
        typeInput.checked = true;
    }
    document.getElementById('addressFormTitle').textContent = 'Edit Address';
    document.getElementById('saveAddressButton').textContent = 'Update Address';
    document.getElementById('cancelEditButton').style.display = 'inline-block';
}

function resetAddressForm() {
    document.getElementById('editAddressId').value = '';
    document.getElementById('addressStreet').value = '';
    document.getElementById('addressCity').value = '';
    document.getElementById('addressState').value = '';
    document.getElementById('addressZip').value = '';
    document.getElementById('addressCountry').value = 'India';
    document.getElementById('addressDefault').checked = false;
    const typeInput = document.querySelector('input[name="addressType"][value="home"]');
    if (typeInput) typeInput.checked = true;
    document.getElementById('addressFormTitle').textContent = 'Add New Address';
    document.getElementById('saveAddressButton').textContent = 'Save Address';
    document.getElementById('cancelEditButton').style.display = 'none';
}

async function handleEditAddress(addressId) {
    const user = getStoredUser();
    if (!user) return;
    try {
        const freshUser = await fetchUserProfile(user.uid);
        setStoredUser(freshUser);
        const address = freshUser.addresses.find(addr => addr._id === addressId);
        if (address) {
            setAddressForm(address);
        }
    } catch (error) {
        console.error(error);
        showProfileMessage('Unable to load the address for editing.', 'danger');
    }
}

async function handleDeleteAddress(addressId) {
    const user = getStoredUser();
    if (!user) return;
    if (!confirm('Delete this address?')) {
        return;
    }

    try {
        const response = await fetch(`/api/users/${encodeURIComponent(user.uid)}/addresses/${encodeURIComponent(addressId)}`, {
            method: 'DELETE'
        });
        const result = await response.json();
        if (!result.success) {
            throw new Error(result.error || 'Unable to remove address.');
        }
        setStoredUser(result.data);
        renderProfile(result.data);
        showProfileMessage('Address deleted successfully.');
    } catch (error) {
        console.error(error);
        showProfileMessage('Unable to delete address.', 'danger');
    }
}

async function handleSetDefaultAddress(addressId) {
    const user = getStoredUser();
    if (!user) return;
    try {
        const address = user.addresses.find(addr => addr._id === addressId);
        if (!address) {
            throw new Error('Address not found');
        }
        const response = await fetch(`/api/users/${encodeURIComponent(user.uid)}/addresses/${encodeURIComponent(addressId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isDefault: true })
        });
        const result = await response.json();
        if (!result.success) {
            throw new Error(result.error || 'Unable to set default address.');
        }
        setStoredUser(result.data);
        renderProfile(result.data);
        showProfileMessage('Default address updated successfully.');
    } catch (error) {
        console.error(error);
        showProfileMessage('Unable to set default address.', 'danger');
    }
}

async function handleAddressFormSubmit(event) {
    event.preventDefault();
    const user = getStoredUser();
    if (!user) {
        window.location.href = '/auth.html?redirect=profile';
        return;
    }

    const addressId = document.getElementById('editAddressId').value;
    const addressPayload = getAddressFormData();

    if (!addressPayload.street || !addressPayload.city || !addressPayload.state || !addressPayload.zipCode) {
        showProfileMessage('Please fill in all required address fields.', 'warning');
        return;
    }

    try {
        const method = addressId ? 'PUT' : 'POST';
        const url = addressId
            ? `/api/users/${encodeURIComponent(user.uid)}/addresses/${encodeURIComponent(addressId)}`
            : `/api/users/${encodeURIComponent(user.uid)}/addresses`;

        const response = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(addressPayload)
        });

        const result = await response.json();
        if (!result.success) {
            throw new Error(result.error || 'Unable to save address.');
        }

        setStoredUser(result.data);
        renderProfile(result.data);
        resetAddressForm();
        showProfileMessage(addressId ? 'Address updated successfully.' : 'Address added successfully.');
    } catch (error) {
        console.error(error);
        showProfileMessage('Unable to save the address.', 'danger');
    }
}

async function handleProfileFormSubmit(event) {
    event.preventDefault();
    const user = getStoredUser();
    if (!user) {
        window.location.href = '/auth.html?redirect=profile';
        return;
    }

    const payload = {
        displayName: document.getElementById('profileName').value.trim(),
        phoneNumber: document.getElementById('profilePhone').value.trim(),
        preferences: {
            newsletter: document.getElementById('prefNewsletter').checked,
            notifications: document.getElementById('prefNotifications').checked
        }
    };

    if (!payload.displayName) {
        showProfileMessage('Your full name is required.', 'warning');
        return;
    }

    try {
        const response = await fetch(`/api/users/${encodeURIComponent(user.uid)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await response.json();
        if (!result.success) {
            throw new Error(result.error || 'Unable to update profile.');
        }
        setStoredUser(result.data);
        renderProfile(result.data);
        showProfileMessage('Profile updated successfully.');
    } catch (error) {
        console.error(error);
        showProfileMessage('Unable to update profile.', 'danger');
    }
}

async function initializeProfilePage() {
    const user = getStoredUser();
    if (!user) {
        window.location.href = '/auth.html?redirect=profile';
        return;
    }

    try {
        const freshUser = await fetchUserProfile(user.uid);
        const orders = await fetchUserOrders(user.uid);
        freshUser.orders = orders;
        setStoredUser(freshUser);
        renderProfile(freshUser);
    } catch (error) {
        console.error(error);
        showProfileMessage('Unable to load profile. Please refresh the page.', 'danger');
    }
}

window.handleEditAddress = handleEditAddress;
window.handleDeleteAddress = handleDeleteAddress;
window.handleSetDefaultAddress = handleSetDefaultAddress;

window.addEventListener('DOMContentLoaded', () => {
    const profileForm = document.getElementById('profileForm');
    const addressForm = document.getElementById('addressForm');
    const cancelEditButton = document.getElementById('cancelEditButton');

    if (profileForm) profileForm.addEventListener('submit', handleProfileFormSubmit);
    if (addressForm) addressForm.addEventListener('submit', handleAddressFormSubmit);
    if (cancelEditButton) cancelEditButton.addEventListener('click', resetAddressForm);

    initializeProfilePage();
});
