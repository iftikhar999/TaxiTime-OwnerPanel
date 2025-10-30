import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import CompanyProfile from '../CompanyProfile';
import * as api from '../../services/api';

// Mock react-hot-toast
jest.mock('react-hot-toast', () => ({
    success: jest.fn(),
    error: jest.fn()
}));

// Mock API calls
jest.mock('../../services/api');

const mockCompanyData = {
    id: 1,
    legalName: 'Test Taxi Company Ltd',
    brandName: 'Test Taxi',
    companyType: 'TAXI_OPERATOR',
    businessModel: 'B2C',
    primaryContactName: 'John Doe',
    primaryContactRole: 'CEO',
    primaryContactEmail: 'john@testtaxi.com',
    primaryContactPhone: '+1-555-0123',
    supportEmail: 'support@testtaxi.com',
    supportPhone: '+1-555-0124',
    billingEmail: 'billing@testtaxi.com',
    hqAddressLine1: '123 Main St',
    hqAddressLine2: 'Suite 100',
    hqCity: 'New York',
    hqState: 'NY',
    hqPostcode: '10001',
    hqCountry: 'USA',
    hqLatitude: '40.7128',
    hqLongitude: '-74.0060',
    dispatchMode: 'AUTO',
    autoAssignRadiusKm: 5.0,
    maxParallelOffers: 3,
    operatingHoursJson: null,
    holidayCalendarJson: null,
    commissionModel: 'PERCENTAGE',
    commissionRate: 15.0,
    driverPayoutFrequency: 'WEEKLY',
    billingCurrency: 'USD',
    voipProvider: 'twilio',
    cctvProvider: 'axis',
    telematicsProvider: 'geotab',
    webhookEndpointUrl: 'https://api.testtaxi.com/webhook',
    alertRecipientEmails: ['alerts@testtaxi.com'],
    dataRetentionDays: 2555,
    isActive: true,
    createdAt: '2024-01-01T00:00:00Z'
};

describe('CompanyProfile Component', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        api.ownerAPI.getCompany.mockResolvedValue(mockCompanyData);
        api.ownerAPI.updateCompany.mockResolvedValue(mockCompanyData);
    });

    test('renders loading state initially', () => {
        api.ownerAPI.getCompany.mockReturnValue(new Promise(() => { })); // Never resolves

        render(<CompanyProfile />);

        expect(screen.getByText(/loading/i)).toBeInTheDocument();
    });

    test('loads and displays company data correctly', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
            expect(screen.getByDisplayValue('Test Taxi')).toBeInTheDocument();
            expect(screen.getByDisplayValue('John Doe')).toBeInTheDocument();
            expect(screen.getByDisplayValue('john@testtaxi.com')).toBeInTheDocument();
        });

        expect(api.ownerAPI.getCompany).toHaveBeenCalledTimes(1);
    });

    test('handles form input changes correctly', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        const legalNameInput = screen.getByDisplayValue('Test Taxi Company Ltd');
        fireEvent.change(legalNameInput, { target: { value: 'Updated Taxi Company Ltd' } });

        expect(screen.getByDisplayValue('Updated Taxi Company Ltd')).toBeInTheDocument();
    });

    test('successfully submits form data', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(api.ownerAPI.updateCompany).toHaveBeenCalledTimes(1);
        });
    });

    test('displays validation errors for required fields', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Clear required field
        const legalNameInput = screen.getByDisplayValue('Test Taxi Company Ltd');
        fireEvent.change(legalNameInput, { target: { value: '' } });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/legal name is required/i)).toBeInTheDocument();
        });
    });

    test('handles API errors gracefully', async () => {
        api.ownerAPI.getCompany.mockRejectedValue(new Error('API Error'));

        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByText(/failed to load company data/i)).toBeInTheDocument();
        });
    });

    test('switches between tabs correctly', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Click on Contact tab
        const contactTab = screen.getByText('Contact');
        fireEvent.click(contactTab);

        expect(screen.getByDisplayValue('john@testtaxi.com')).toBeInTheDocument();
        expect(screen.getByDisplayValue('support@testtaxi.com')).toBeInTheDocument();

        // Click on Address tab
        const addressTab = screen.getByText('Address');
        fireEvent.click(addressTab);

        expect(screen.getByDisplayValue('123 Main St')).toBeInTheDocument();
        expect(screen.getByDisplayValue('New York')).toBeInTheDocument();
    });

    test('validates email addresses correctly', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('john@testtaxi.com')).toBeInTheDocument();
        });

        // Switch to Contact tab
        const contactTab = screen.getByText('Contact');
        fireEvent.click(contactTab);

        const emailInput = screen.getByDisplayValue('john@testtaxi.com');
        fireEvent.change(emailInput, { target: { value: 'invalid-email' } });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/invalid email address/i)).toBeInTheDocument();
        });
    });

    test('validates phone numbers correctly', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('+1-555-0123')).toBeInTheDocument();
        });

        // Switch to Contact tab
        const contactTab = screen.getByText('Contact');
        fireEvent.click(contactTab);

        const phoneInput = screen.getByDisplayValue('+1-555-0123');
        fireEvent.change(phoneInput, { target: { value: 'invalid-phone' } });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/invalid phone number/i)).toBeInTheDocument();
        });
    });

    test('handles commission rate validation', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Switch to Billing tab
        const billingTab = screen.getByText('Billing');
        fireEvent.click(billingTab);

        const commissionInput = screen.getByDisplayValue('15');
        fireEvent.change(commissionInput, { target: { value: '101' } });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/commission rate must be between 0 and 100/i)).toBeInTheDocument();
        });
    });

    test('displays company status correctly', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByText('Active')).toBeInTheDocument();
        });

        // Test inactive status
        api.ownerAPI.getCompany.mockResolvedValue({
            ...mockCompanyData,
            isActive: false
        });

        // Reload component
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByText('Inactive')).toBeInTheDocument();
        });
    });

    test('handles operating hours configuration', async () => {
        const mockOperatingHours = {
            monday: { open: '06:00', close: '22:00', isOpen: true },
            tuesday: { open: '06:00', close: '22:00', isOpen: true },
            wednesday: { open: '06:00', close: '22:00', isOpen: true },
            thursday: { open: '06:00', close: '22:00', isOpen: true },
            friday: { open: '06:00', close: '22:00', isOpen: true },
            saturday: { open: '08:00', close: '20:00', isOpen: true },
            sunday: { open: '08:00', close: '20:00', isOpen: false }
        };

        api.ownerAPI.getCompany.mockResolvedValue({
            ...mockCompanyData,
            operatingHoursJson: JSON.stringify(mockOperatingHours)
        });

        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Switch to Operations tab
        const operationsTab = screen.getByText('Operations');
        fireEvent.click(operationsTab);

        // Check if operating hours are displayed
        expect(screen.getByText('Monday')).toBeInTheDocument();
        expect(screen.getByText('Sunday')).toBeInTheDocument();
    });

    test('handles dispatch mode selection', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Switch to Operations tab
        const operationsTab = screen.getByText('Operations');
        fireEvent.click(operationsTab);

        const dispatchSelect = screen.getByDisplayValue('AUTO');
        fireEvent.change(dispatchSelect, { target: { value: 'MANUAL' } });

        expect(screen.getByDisplayValue('MANUAL')).toBeInTheDocument();
    });

    test('validates radius and offers configuration', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Switch to Operations tab
        const operationsTab = screen.getByText('Operations');
        fireEvent.click(operationsTab);

        const radiusInput = screen.getByDisplayValue('5');
        fireEvent.change(radiusInput, { target: { value: '0' } });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/radius must be greater than 0/i)).toBeInTheDocument();
        });
    });

    test('handles integration settings correctly', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Switch to Integrations tab
        const integrationsTab = screen.getByText('Integrations');
        fireEvent.click(integrationsTab);

        expect(screen.getByDisplayValue('twilio')).toBeInTheDocument();
        expect(screen.getByDisplayValue('axis')).toBeInTheDocument();
        expect(screen.getByDisplayValue('geotab')).toBeInTheDocument();
    });

    test('handles webhook URL validation', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Switch to Integrations tab
        const integrationsTab = screen.getByText('Integrations');
        fireEvent.click(integrationsTab);

        const webhookInput = screen.getByDisplayValue('https://api.testtaxi.com/webhook');
        fireEvent.change(webhookInput, { target: { value: 'invalid-url' } });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/invalid webhook url/i)).toBeInTheDocument();
        });
    });

    test('handles alert recipient emails correctly', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Switch to Integrations tab
        const integrationsTab = screen.getByText('Integrations');
        fireEvent.click(integrationsTab);

        expect(screen.getByText('alerts@testtaxi.com')).toBeInTheDocument();
    });

    test('shows save button disabled when form is invalid', async () => {
        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        // Clear required field
        const legalNameInput = screen.getByDisplayValue('Test Taxi Company Ltd');
        fireEvent.change(legalNameInput, { target: { value: '' } });

        const saveButton = screen.getByText(/save changes/i);
        expect(saveButton).toBeDisabled();
    });

    test('shows loading state during save operation', async () => {
        api.ownerAPI.updateCompany.mockReturnValue(new Promise(() => { })); // Never resolves

        render(<CompanyProfile />);

        await waitFor(() => {
            expect(screen.getByDisplayValue('Test Taxi Company Ltd')).toBeInTheDocument();
        });

        const saveButton = screen.getByText(/save changes/i);
        fireEvent.click(saveButton);

        await waitFor(() => {
            expect(screen.getByText(/saving/i)).toBeInTheDocument();
        });
    });
});