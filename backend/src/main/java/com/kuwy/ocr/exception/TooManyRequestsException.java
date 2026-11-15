package com.kuwy.ocr.exception;

/**
 * Thrown when an IP address or account exceeds allowed authentication rate limits.
 */
public class TooManyRequestsException extends RuntimeException {
    public TooManyRequestsException(String message) {
        super(message);
    }
}
