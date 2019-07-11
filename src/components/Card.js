import React, { Component } from 'react';
import { Link } from 'gatsby'

class Card extends Component {

    render = () => (
        <div className="card-enclosure">
        <a href={this.props.link}>
            <div className="card">
                <div className="thumbnail" style={
                    {
                        backgroundImage: `url('${this.props.thumbnail}')`
                    }
                }>
                    <p className="banner-text">{this.props.bannerText}</p>
                </div>
                <div className="info-text">
                    <p className="subtle-text">{this.props.subtleText}</p>
                    <p className="heading">{this.props.heading}</p>
                    <p className="synopsis">{this.props.synopsis}</p>
                </div>
            </div>
        </a>
        </div>
    )

}

export default Card