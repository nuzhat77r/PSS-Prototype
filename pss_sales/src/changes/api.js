const API_URL = 'http://localhost:3000';

export const searchClients = async (query) => {
    try {
        // Search by first name, last name, or ID
        // json-server supports full-text search with `q`, or specific field filters
        // We will fetch all and filter client-side for better multi-field matching if needed, 
        // or usage `q` for simple search.
        const response = await fetch(`${API_URL}/clients?q=${query}`);
        if (!response.ok) throw new Error('Network response was not ok');
        return await response.json();
    } catch (error) {
        console.error('Error searching clients:', error);
        return [];
    }
};

export const getClients = async () => {
    try {
        const response = await fetch(`${API_URL}/clients`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching clients:', error);
        return [];
    }
};

export const searchPnrs = async (pnr) => {
    try {
        const response = await fetch(`${API_URL}/pnrs?pnr=${pnr}`);
        return await response.json();
    } catch (error) {
        console.error('Error searching PNR:', error);
        return [];
    }
};

export const getPnrs = async () => {
    try {
        const response = await fetch(`${API_URL}/pnrs`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching PNRs:', error);
        return [];
    }
};

export const getPnrByCode = async (pnr) => {
    try {
        if (!pnr || !pnr.trim()) {
            return null;
        }

        // Get all PNRs and find exact match
        const allPnrs = await getPnrs();
        const searchTerm = pnr.trim().toUpperCase();

        // Find exact match (case-insensitive)
        const exactMatch = allPnrs.find(p =>
            p.pnr?.toUpperCase() === searchTerm
        );

        return exactMatch || null;
    } catch (error) {
        console.error('Error fetching PNR by code:', error);
        return null;
    }
};

// Create new PNR
export const createPnr = async (pnrData) => {
    try {
        const response = await fetch(`${API_URL}/pnrs`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(pnrData),
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating PNR:', error);
        throw error;
    }
};

// Create new PNR with ownership tracking (for RBAC)
export const createPnrWithOwnership = async (pnrData, user) => {
    try {
        const enrichedData = {
            ...pnrData,
            agencyId: user?.agencyId || null,
            corporateId: user?.corporateId || null,
        };
        return await createPnr(enrichedData);
    } catch (error) {
        console.error('Error creating PNR with ownership:', error);
        throw error;
    }
};

// Create new client
export const createClient = async (clientData) => {
    try {
        const response = await fetch(`${API_URL}/clients`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(clientData),
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating client:', error);
        throw error;
    }
};

// Update existing PNR
export const updatePnr = async (pnrId, pnrData) => {
    try {
        const response = await fetch(`${API_URL}/pnrs/${pnrId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(pnrData),
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating PNR:', error);
        throw error;
    }
};

// Get PNR by ID
export const getPnrById = async (pnrId) => {
    try {
        const response = await fetch(`${API_URL}/pnrs/${pnrId}`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching PNR:', error);
        throw error;
    }
};

// Get PNRs with RBAC filtering
export const getPnrsWithRbac = async (user) => {
    try {
        const { filterPnrsByAccess } = await import('../utils/auth.js');
        const allPnrs = await getPnrs();
        return filterPnrsByAccess(allPnrs, user);
    } catch (error) {
        console.error('Error fetching PNRs with RBAC:', error);
        return [];
    }
};

// Update PNR with permission check
export const updatePnrIfAllowed = async (pnrId, pnrData, user) => {
    try {
        const { canManagePnr } = await import('../utils/auth.js');
        const pnr = await getPnrById(pnrId);

        if (!canManagePnr(user, pnr)) {
            throw new Error('You do not have permission to update this PNR');
        }

        return await updatePnr(pnrId, pnrData);
    } catch (error) {
        console.error('Error updating PNR:', error);
        throw error;
    }
};

// Cashbox endpoints
export const getCashboxes = async () => {
    try {
        const response = await fetch(`${API_URL}/cashboxes`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching cashboxes:', error);
        return [];
    }
};

export const createCashbox = async (cashboxData) => {
    try {
        const response = await fetch(`${API_URL}/cashboxes`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(cashboxData),
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating cashbox:', error);
        throw error;
    }
};

export const updateCashbox = async (cashboxId, cashboxData) => {
    try {
        const response = await fetch(`${API_URL}/cashboxes/${cashboxId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(cashboxData),
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating cashbox:', error);
        throw error;
    }
};

export const getCashboxTransactions = async (cashboxId) => {
    try {
        const url = cashboxId ? `${API_URL}/cashboxTransactions?cashboxId=${cashboxId}` : `${API_URL}/cashboxTransactions`;
        const response = await fetch(url);
        return await response.json();
    } catch (error) {
        console.error('Error fetching cashbox transactions:', error);
        return [];
    }
};

export const createCashboxTransaction = async (txnData) => {
    try {
        const response = await fetch(`${API_URL}/cashboxTransactions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(txnData),
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating cashbox transaction:', error);
        throw error;
    }
};
// Customers separate from clients/pnrs
export const getCustomers = async () => {
    try {
        const response = await fetch(`${API_URL}/customers`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching customers:', error);
        return [];
    }
};

export const createCustomer = async (customerData) => {
    try {
        const response = await fetch(`${API_URL}/customers`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(customerData),
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating customer:', error);
        throw error;
    }
};

export const updateCustomer = async (id, customerData) => {
    try {
        const response = await fetch(`${API_URL}/customers/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(customerData),
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating customer:', error);
        throw error;
    }
};

export const deleteCustomer = async (id) => {
    try {
        const response = await fetch(`${API_URL}/customers/${id}`, {
            method: 'DELETE',
        });
        if (!response.ok) throw new Error('Failed to delete customer');
        return true;
    } catch (error) {
        console.error('Error deleting customer:', error);
        throw error;
    }
};


export const getMessages = async () => {
    try {
        const response = await fetch(`${API_URL}/messages`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching messages:', error);
        return [];
    }
};

// Authentication & User Management
export const loginUser = async (username, password) => {
    try {
        console.log('🔐 LOGIN ATTEMPT:', { username, password });
        
        // Try users array first
        let response = await fetch(`${API_URL}/users?username=${username}`);
        let users = await response.json();

        let user = null;
        if (users.length > 0) {
            user = users[0];
        } else {
            // Try agencies array (for direct agency login - agent credentials)
            // First check localStorage for recently created agencies
            let agencies = [];
            const localStorageAgencies = JSON.parse(localStorage.getItem('pss_agencies') || '[]');
            
            console.log('📦 localStorage agencies:', localStorageAgencies);
            
            // Combine localStorage and API agencies
            if (localStorageAgencies.length > 0) {
                agencies = [...localStorageAgencies];
            }
            
            // Also try to get from API and merge
            try {
                response = await fetch(`${API_URL}/agencies`);
                if (response.ok) {
                    const apiAgencies = await response.json();
                    // Merge, with localStorage taking precedence
                    const apiAgenciesMerged = apiAgencies.filter(
                        a => !agencies.find(la => la.id === a.id)
                    );
                    agencies = [...agencies, ...apiAgenciesMerged];
                }
            } catch (err) {
                console.log('📡 API fetch skipped, using localStorage only');
            }
            
            console.log('🔍 Total agencies available:', agencies.length);
            
            // Check if this is an agent login (agentUsername)
            let agencyForAgent = agencies.find(a => {
                console.log(`  Checking agency: ${a.id}, agentUsername: ${a.agentUsername} vs input: ${username}`);
                return a.agentUsername === username;
            });
            
            if (agencyForAgent) {
                console.log('✓ Found agency for agent:', agencyForAgent.id);
                console.log('  Stored password:', agencyForAgent.agentPassword);
                console.log('  Input password:', password);
                console.log('  Match?', agencyForAgent.agentPassword === password);
                
                // Verify password
                if (agencyForAgent.agentPassword === password) {
                    console.log('✓ Password verified! Creating user...');
                    user = {
                        id: agencyForAgent.id,
                        username: agencyForAgent.agentUsername,
                        name: agencyForAgent.agentEmail?.split('@')[0] || agencyForAgent.owner,
                        email: agencyForAgent.agentEmail,
                        role: 'AGENCY',
                        agencyId: agencyForAgent.id,
                        isAgent: true,
                        features: agencyForAgent.features || []
                    };
                } else {
                    // Agent username found but password is wrong
                    console.log('✗ Password mismatch!');
                    throw new Error('Invalid password');
                }
            } else {
                console.log('❌ No agent found with username:', username);
                console.log('   Available agent usernames:', agencies.map(a => a.agentUsername).filter(Boolean));
                
                // Look for agency with direct login
                try {
                    response = await fetch(`${API_URL}/agencies?username=${username}`);
                    let agencyList = await response.json();
                    if (agencyList.length > 0) {
                        // Create user object from agency
                        user = {
                            id: agencyList[0].id,
                            username: agencyList[0].username,
                            password: agencyList[0].password,
                            name: agencyList[0].name,
                            email: agencyList[0].email,
                            role: 'AGENCY',
                            agencyId: agencyList[0].id,
                            features: agencyList[0].features || []
                        };
                    } else {
                        // Try corporates array (for direct corporate login)
                        response = await fetch(`${API_URL}/corporates?username=${username}`);
                        let corporates = await response.json();
                        if (corporates.length > 0) {
                            user = {
                                id: corporates[0].id,
                                username: corporates[0].username,
                                password: corporates[0].password,
                                name: corporates[0].name,
                                email: corporates[0].email,
                                role: 'CORPORATE',
                                corporateId: corporates[0].id,
                                features: corporates[0].features || []
                            };
                        }
                    }
                } catch (err) {
                    console.error('Error fetching from API:', err);
                }
            }
        }

        if (!user) {
            console.log('❌ User not found');
            throw new Error('User not found');
        }

        // In production, use bcrypt or server-side validation
        // Skip password check for agents - already validated above
        if (!user.isAgent && user.password !== password) {
            console.log('❌ Password invalid for non-agent user');
            throw new Error('Invalid password');
        }

        console.log('✓ LOGIN SUCCESS:', user);
        const { password: _, ...userWithoutPassword } = user;

        // Load features from agency/corporate if not already loaded
        if (user.role === 'AGENCY' && user.agencyId && !user.features) {
            try {
                const agencyResponse = await fetch(`${API_URL}/agencies/${user.agencyId}`);
                if (agencyResponse.ok) {
                    const agency = await agencyResponse.json();
                    userWithoutPassword.features = agency.features || [];
                }
            } catch (err) {
                console.error('Error fetching agency features:', err);
            }
        } else if (user.role === 'CORPORATE' && user.corporateId && !user.features) {
            try {
                const corpResponse = await fetch(`${API_URL}/corporates/${user.corporateId}`);
                if (corpResponse.ok) {
                    const corporate = await corpResponse.json();
                    userWithoutPassword.features = corporate.features || [];
                }
            } catch (err) {
                console.error('Error fetching corporate features:', err);
            }
        }

        return userWithoutPassword;
    } catch (error) {
        console.error('❌ LOGIN ERROR:', error.message);
        throw error;
    }
};

export const getUsers = async () => {
    try {
        const response = await fetch(`${API_URL}/users`);
        return await response.json();
    } catch (error) {
        console.error('Error fetching users:', error);
        return [];
    }
};

export const createUser = async (userData) => {
    try {
        const response = await fetch(`${API_URL}/users`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                id: `user_${Date.now()}`,
                ...userData,
                createdAt: new Date().toISOString(),
            }),
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating user:', error);
        throw error;
    }
};

export const updateUser = async (userId, userData) => {
    try {
        const response = await fetch(`${API_URL}/users/${userId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                ...userData,
                updatedAt: new Date().toISOString(),
            }),
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating user:', error);
        throw error;
    }
};

export const deleteUser = async (userId) => {
    try {
        const response = await fetch(`${API_URL}/users/${userId}`, {
            method: 'DELETE',
        });
        if (!response.ok) throw new Error('Failed to delete user');
        return true;
    } catch (error) {
        console.error('Error deleting user:', error);
        throw error;
    }
};

// Agencies Management
export const getAgencies = async (userAgencyId = null) => {
    try {
        const response = await fetch(`${API_URL}/agencies`);
        let agencies = await response.json();

        // If a specific agencyId is provided, return only that agency (for agency users)
        if (userAgencyId) {
            agencies = agencies.filter(a => a.id === userAgencyId);
        }

        return agencies;
    } catch (error) {
        console.error('Error fetching agencies:', error);
        return [];
    }
};

export const createAgency = async (agencyData) => {
    try {
        const response = await fetch(`${API_URL}/agencies`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                id: `agency_${Date.now()}`,
                ...agencyData,
                createdAt: new Date().toISOString(),
                status: 'ACTIVE',
            }),
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating agency:', error);
        throw error;
    }
};

export const updateAgency = async (agencyId, agencyData) => {
    try {
        const response = await fetch(`${API_URL}/agencies/${agencyId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                ...agencyData,
                updatedAt: new Date().toISOString(),
            }),
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating agency:', error);
        throw error;
    }
};

export const deleteAgency = async (agencyId) => {
    try {
        const response = await fetch(`${API_URL}/agencies/${agencyId}`, {
            method: 'DELETE',
        });
        if (!response.ok) throw new Error('Failed to delete agency');
        return true;
    } catch (error) {
        console.error('Error deleting agency:', error);
        throw error;
    }
};

// Corporates Management
export const getCorporates = async (userCorporateId = null) => {
    try {
        const response = await fetch(`${API_URL}/corporates`);
        let corporates = await response.json();

        // If a specific corporateId is provided, return only that corporate (for corporate users)
        if (userCorporateId) {
            corporates = corporates.filter(c => c.id === userCorporateId);
        }

        return corporates;
    } catch (error) {
        console.error('Error fetching corporates:', error);
        return [];
    }
};

export const createCorporate = async (corporateData) => {
    try {
        const response = await fetch(`${API_URL}/corporates`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                id: `corp_${Date.now()}`,
                ...corporateData,
                createdAt: new Date().toISOString(),
                status: 'ACTIVE',
            }),
        });
        return await response.json();
    } catch (error) {
        console.error('Error creating corporate:', error);
        throw error;
    }
};

export const updateCorporate = async (corporateId, corporateData) => {
    try {
        const response = await fetch(`${API_URL}/corporates/${corporateId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                ...corporateData,
                updatedAt: new Date().toISOString(),
            }),
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating corporate:', error);
        throw error;
    }
};

export const deleteCorporate = async (corporateId) => {
    try {
        const response = await fetch(`${API_URL}/corporates/${corporateId}`, {
            method: 'DELETE',
        });
        if (!response.ok) throw new Error('Failed to delete corporate');
        return true;
    } catch (error) {
        console.error('Error deleting corporate:', error);
        throw error;
    }
};

// Flights Management
export const searchFlights = async (criteria) => {
    try {
        await new Promise(resolve => setTimeout(resolve, 300));
        const origin = (criteria?.origin || 'DAC').toUpperCase();
        const destination = (criteria?.destination || 'CXB').toUpperCase();
        const viaCandidates = ['CGP', 'JSR', 'SPD', 'ZYL'].filter((code) => code !== origin && code !== destination);
        const via1 = viaCandidates[0] || destination;
        const via2 = viaCandidates[1] || via1;

        return [
            {
                id: 'BS101', flightNumber: 'BS101',
                depart: '07:25', departureTime: '07:25',
                arrive: '11:35', arrivalTime: '11:35',
                duration: '4h 10m',
                aircraft: 'Airbus A320', aircraftType: 'Airbus A320',
                cabin: 'Premium Economy',
                slot: 'morning',
                stopover: { via: via1, duration: '1h 05m' },
                segments: [
                    { leg: 'Outbound 1', from: origin, to: via1, depart: '07:25', arrive: '08:15', flightNo: 'BS101', aircraft: 'ATR 72-600' },
                    { leg: 'Outbound 2', from: via1, to: destination, depart: '09:20', arrive: '11:35', flightNo: 'BS501', aircraft: 'Dash 8 Q400' },
                ],
                origin, destination
            },
            {
                id: 'BS201', flightNumber: 'BS201',
                depart: '12:10', departureTime: '12:10',
                arrive: '15:55', arrivalTime: '15:55',
                duration: '3h 45m',
                aircraft: 'Boeing 737', aircraftType: 'Boeing 737',
                cabin: 'Business',
                slot: 'afternoon',
                stopover: { via: via2, duration: '45m' },
                segments: [
                    { leg: 'Outbound 1', from: origin, to: via2, depart: '12:10', arrive: '13:45', flightNo: 'BS201', aircraft: 'Boeing 737-800' },
                    { leg: 'Outbound 2', from: via2, to: destination, depart: '14:30', arrive: '15:55', flightNo: 'BS601', aircraft: 'Boeing 787-8' },
                ],
                origin, destination
            },
            {
                id: 'BS301', flightNumber: 'BS301',
                depart: '19:30', departureTime: '19:30',
                arrive: '23:15', arrivalTime: '23:15',
                duration: '3h 45m',
                aircraft: 'Airbus A320', aircraftType: 'Airbus A320',
                cabin: 'Economy',
                slot: 'evening',
                stopover: null,
                segments: [
                    { leg: 'Outbound', from: origin, to: destination, depart: '19:30', arrive: '23:15', flightNo: 'BS301', aircraft: 'Airbus A320neo' },
                ],
                origin, destination
            },
        ];
    } catch (error) {
        console.error('Error searching flights:', error);
        return [];
    }
};

export const getFlightById = async (id) => {
    try {
        const response = await fetch(`${API_URL}/flights/${id}`);
        if (!response.ok) throw new Error('Flight not found');
        return await response.json();
    } catch (error) {
        console.error('Error fetching flight:', error);
        return null;
    }
};

// Agent Portal & Setup Management
export const getAgencyForAgent = async (agencyId) => {
    try {
        const response = await fetch(`${API_URL}/agencies/${agencyId}`);
        if (!response.ok) throw new Error('Agency not found');
        return await response.json();
    } catch (error) {
        console.error('Error fetching agency for agent:', error);
        return null;
    }
};

export const updateAgentAgency = async (agencyId, updatedData) => {
    try {
        const response = await fetch(`${API_URL}/agencies/${agencyId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                ...updatedData,
                updatedAt: new Date().toISOString(),
            }),
        });
        if (!response.ok) throw new Error('Failed to update agency');
        return await response.json();
    } catch (error) {
        console.error('Error updating agency from agent portal:', error);
        throw error;
    }
};

export const submitAgentDocuments = async (agencyId, documentsData) => {
    try {
        const agencies = await getAgencies();
        const agency = agencies.find(a => a.id === agencyId);
        
        if (!agency) throw new Error('Agency not found');
        
        const updated = {
            ...agency,
            submittedDocuments: documentsData.submittedDocuments || [],
            setupStatus: {
                ...agency.setupStatus,
                documents_submitted: documentsData.submittedDocuments?.length > 0,
            }
        };
        
        return await updateAgency(agencyId, updated);
    } catch (error) {
        console.error('Error submitting documents:', error);
        throw error;
    }
};

export const updateAgentSetupStatus = async (agencyId, setupStatus) => {
    try {
        const response = await fetch(`${API_URL}/agencies/${agencyId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                setupStatus,
                updatedAt: new Date().toISOString(),
            }),
        });
        if (!response.ok) throw new Error('Failed to update setup status');
        return await response.json();
    } catch (error) {
        console.error('Error updating setup status:', error);
        throw error;
    }
};