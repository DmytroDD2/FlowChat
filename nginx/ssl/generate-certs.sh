#!/bin/bash

# SSL Certificate Generation Script for FlowChat
# This script generates SSL certificates for production deployment

set -e

# Configuration
DOMAIN=${1:-"flowchat.example.com"}
CERT_DIR="$(dirname "$0")"
KEY_FILE="$CERT_DIR/key.pem"
CERT_FILE="$CERT_DIR/cert.pem"
CSR_FILE="$CERT_DIR/cert.csr"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if OpenSSL is installed
check_openssl() {
    if ! command -v openssl &> /dev/null; then
        log_error "OpenSSL is not installed. Please install OpenSSL first."
        exit 1
    fi
}

# Generate self-signed certificate for development
generate_self_signed() {
    log_info "Generating self-signed certificate for development..."
    
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout "$KEY_FILE" \
        -out "$CERT_FILE" \
        -subj "/C=US/ST=State/L=City/O=FlowChat/OU=IT Department/CN=$DOMAIN" \
        -addext "subjectAltName=DNS:$DOMAIN,DNS:www.$DOMAIN,DNS:localhost,IP:127.0.0.1"
    
    log_success "Self-signed certificate generated"
}

# Generate certificate signing request for production
generate_csr() {
    log_info "Generating certificate signing request for production..."
    
    # Create private key
    openssl genrsa -out "$KEY_FILE" 2048
    
    # Create CSR
    openssl req -new -key "$KEY_FILE" -out "$CSR_FILE" \
        -subj "/C=US/ST=State/L=City/O=FlowChat/OU=IT Department/CN=$DOMAIN" \
        -addext "subjectAltName=DNS:$DOMAIN,DNS:www.$DOMAIN"
    
    log_success "Certificate signing request generated"
    log_info "CSR file: $CSR_FILE"
    log_info "Send this CSR to your certificate authority for signing"
}

# Generate Let's Encrypt certificate (requires certbot)
generate_letsencrypt() {
    log_info "Generating Let's Encrypt certificate..."
    
    if ! command -v certbot &> /dev/null; then
        log_error "Certbot is not installed. Please install certbot first."
        log_info "Installation: sudo apt install certbot python3-certbot-nginx"
        exit 1
    fi
    
    # Stop nginx if running
    if docker-compose ps nginx | grep -q "Up"; then
        log_info "Stopping nginx for certificate generation..."
        docker-compose stop nginx
    fi
    
    # Generate certificate
    certbot certonly --standalone -d "$DOMAIN" -d "www.$DOMAIN" \
        --email "admin@$DOMAIN" --agree-tos --non-interactive
    
    # Copy certificates
    cp "/etc/letsencrypt/live/$DOMAIN/privkey.pem" "$KEY_FILE"
    cp "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" "$CERT_FILE"
    
    log_success "Let's Encrypt certificate generated"
    
    # Restart nginx
    docker-compose start nginx
}

# Validate certificate
validate_certificate() {
    log_info "Validating certificate..."
    
    if [[ -f "$CERT_FILE" && -f "$KEY_FILE" ]]; then
        # Check certificate details
        openssl x509 -in "$CERT_FILE" -text -noout | grep -E "(Subject:|Not Before|Not After|DNS:|IP:)"
        
        # Test certificate and key match
        cert_md5=$(openssl x509 -noout -modulus -in "$CERT_FILE" | openssl md5)
        key_md5=$(openssl rsa -noout -modulus -in "$KEY_FILE" | openssl md5)
        
        if [[ "$cert_md5" == "$key_md5" ]]; then
            log_success "Certificate and key match"
        else
            log_error "Certificate and key do not match"
            exit 1
        fi
    else
        log_error "Certificate files not found"
        exit 1
    fi
}

# Set proper permissions
set_permissions() {
    log_info "Setting certificate permissions..."
    
    chmod 600 "$KEY_FILE"
    chmod 644 "$CERT_FILE"
    
    # Set ownership to nginx user if running in Docker
    if command -v docker &> /dev/null; then
        chown 101:101 "$KEY_FILE" "$CERT_FILE" 2>/dev/null || true
    fi
    
    log_success "Permissions set"
}

# Main function
main() {
    log_info "SSL Certificate Generation for FlowChat"
    log_info "Domain: $DOMAIN"
    echo ""
    
    check_openssl
    
    case "${2:-self-signed}" in
        "self-signed")
            generate_self_signed
            ;;
        "csr")
            generate_csr
            ;;
        "letsencrypt")
            generate_letsencrypt
            ;;
        *)
            log_error "Unknown certificate type: $2"
            echo "Usage: $0 <domain> [self-signed|csr|letsencrypt]"
            exit 1
            ;;
    esac
    
    validate_certificate
    set_permissions
    
    log_success "SSL certificate setup completed!"
    echo ""
    log_info "Certificate files:"
    log_info "  Private Key: $KEY_FILE"
    log_info "  Certificate: $CERT_FILE"
    echo ""
    log_info "Next steps:"
    log_info "  1. Restart nginx: docker-compose restart nginx"
    log_info "  2. Test HTTPS: curl -k https://$DOMAIN"
    log_info "  3. Verify certificate: openssl s_client -connect $DOMAIN:443 -servername $DOMAIN"
}

# Show help
show_help() {
    echo "SSL Certificate Generation Script for FlowChat"
    echo ""
    echo "Usage: $0 <domain> [type]"
    echo ""
    echo "Arguments:"
    echo "  domain    Domain name for the certificate"
    echo "  type      Certificate type (default: self-signed)"
    echo ""
    echo "Certificate Types:"
    echo "  self-signed    Generate self-signed certificate for development"
    echo "  csr           Generate certificate signing request for production"
    echo "  letsencrypt   Generate Let's Encrypt certificate (requires certbot)"
    echo ""
    echo "Examples:"
    echo "  $0 flowchat.example.com self-signed"
    echo "  $0 flowchat.example.com csr"
    echo "  $0 flowchat.example.com letsencrypt"
}

# Handle arguments
if [[ "$1" == "-h" || "$1" == "--help" ]]; then
    show_help
    exit 0
fi

if [[ $# -lt 1 ]]; then
    log_error "Domain name is required"
    show_help
    exit 1
fi

main "$@"
