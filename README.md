
# Cyvatrix – Cybersecurity Awareness Web Application

## Project Overview

Cyvatrix is a cybersecurity awareness web application developed for the IT 340 course.

The application helps users learn about cybersecurity, evaluate sample password strength, search for known vulnerabilities, and track personal security habits.

The project uses a three-tier architecture with separate virtual machines for the Front-End, Back-End, and Database.

## Technologies Used

**Front-End**
- HTML5, CSS3, JavaScript
- Node.js HTTP Server
- NVD API Integration

**Back-End**
- Ubuntu Server
- Node.js and Express.js
- JWT Authentication
- bcrypt Password Hashing
- TOTP Multi-Factor Authentication
- AES-256-GCM Encryption
- Custom Application Logging

**Database**
- MongoDB
- Authentication and Access Control
- User Accounts and Security Checklist Storage

**Infrastructure**
- VMware Fusion
- Ubuntu Desktop and Ubuntu Server
- Host-Only Networking
- UFW Firewall

## System Architecture

Cyvatrix uses three virtual machines:

| Component | IP Address | Service |
|---|---|---|
| Front-End | 192.168.145.129 | HTTP Port 3000 |
| Back-End | 192.168.145.128 | Express API Port 5000 |
| Database | 192.168.145.131 | MongoDB Port 27017 |

The Front-End communicates with the Back-End through an API proxy.

The Back-End manages authentication, authorization, application logic, and database operations.

MongoDB stores user accounts, hashed passwords, encrypted MFA secrets, and Security Checklist data.

Firewall rules restrict direct database access from the Front-End.

These IP addresses belong to the project's private lab environment.

## Main Features

### User Authentication

- User registration and login
- Password hashing using bcrypt
- JWT-based session authentication
- HttpOnly session cookies
- Logout functionality

### Multi-Factor Authentication

- Time-Based One-Time Passwords (TOTP)
- Authenticator application support
- Encrypted MFA secret storage
- Second-factor verification during login
- Limited MFA attempts per challenge
- TOTP replay protection

### Vulnerability Search

- Integration with the NIST NVD API
- Search by CVE ID or keyword
- Display vulnerability descriptions
- Display CVSS scores and severity ratings
- Display publication information

### Password Strength Checker

- Client-side password evaluation
- Length and pattern analysis
- Password security recommendations
- No password submission to the server

### Security Checklist

- Personalized security recommendations
- MongoDB-backed progress storage
- Automatic MFA status detection
- Persistent user-specific checklist data
- Last-updated timestamp

### Application Logging

- User registration events
- Password hashing events
- Login failures
- Login success events for password-only sessions
- Logout events

Application logs are stored on the Back-End and excluded from Git.

## Security Testing

The following tests were performed successfully:

- Authentication and unauthorized access tests
- User data isolation
- MFA login verification
- Invalid MFA code rejection
- MFA attempt limits
- TOTP replay protection
- Expired TOTP code rejection outside the accepted window
- UFW firewall configuration verification
- Front-End to Back-End connectivity
- Back-End to MongoDB connectivity
- Direct Front-End to MongoDB connection blocking
- Application log generation and file permissions
- Security Checklist database persistence
- Final integration testing

## Known Limitations

Cyvatrix is an educational laboratory project and is not production-ready.

The current environment uses HTTP. Production deployment requires HTTPS, secure cookies, CSRF protection, account/IP-based authentication rate limiting, and a secure MFA account recovery process.

Additional security testing and monitoring are recommended before any public deployment.

## Project Status

Milestone 3 features and the planned functional and security tests have been completed in the laboratory environment.
